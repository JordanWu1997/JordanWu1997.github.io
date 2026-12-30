"""Incremental SQLite + FTS5 bilingual (EN + CJK) Vault Index for Purrfolio PKM.

Strict database-level visibility isolation:
- `visibility='public'`  -> only published notes/projects/cats/sheets (draft != true)
- `visibility='all'`     -> owner-authenticated vault (includes drafts + sparks.json)
"""
from __future__ import annotations

import datetime as dt
import json
import re
import sqlite3
import threading
import urllib.parse
from pathlib import Path

_CJK_RUN_RE = re.compile(r'[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+')
_ASCII_WORD_RE = re.compile(r'[a-z0-9][a-z0-9_+-]{1,}', re.IGNORECASE)
_STOPWORDS = frozenset({
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
    'have', 'has', 'had', 'not', 'but', 'you', 'your', 'about', 'into', 'over',
    'then', 'than', 'when', 'where', 'what', 'which', 'who', 'how', 'can', 'will',
    'just', 'also', 'more', 'some', 'such', 'only', 'very', 'been', 'being',
    'they', 'their', 'them', 'there', 'here', 'each', 'many', 'most', 'does',
    'http', 'https', 'www', 'com', 'org', 'net', 'html', 'markdown', 'note', 'notes',
    'draft', 'title', 'summary', 'tags', 'date', 'type', 'lang', 'true', 'false',
})
_HEADING_RE = re.compile(r'^#{1,3}\s+(.+)$', re.MULTILINE)
_FM_RE = re.compile(r'^---\s*\n([\s\S]*?)\n---\s*\n?')


def index_text_for_fts(text: str) -> str:
    """Emit lowercase ASCII words plus CJK unigrams and bigrams for FTS5 BM25."""
    if not text:
        return ''
    low = text.lower()
    tokens: list[str] = []
    tokens.extend(m.group(0) for m in _ASCII_WORD_RE.finditer(low))
    for run in _CJK_RUN_RE.findall(low):
        n = len(run)
        for i in range(n):
            tokens.append(run[i])
            if i + 1 < n:
                tokens.append(run[i:i + 2])
    return ' '.join(tokens)


def _extract_query_terms(query: str, max_terms: int = 16) -> list[str]:
    low = (query or '').lower()
    seen: set[str] = set()
    terms: list[str] = []

    def add(tok: str) -> None:
        if not tok or tok in seen or tok in _STOPWORDS:
            return
        seen.add(tok)
        terms.append(tok)

    for m in _ASCII_WORD_RE.finditer(low):
        add(m.group(0))
    for run in _CJK_RUN_RE.findall(low):
        if len(run) == 1:
            add(run)
        else:
            # Prefer bigrams for CJK precision; include unigrams for 2-char queries too
            for i in range(len(run) - 1):
                add(run[i:i + 2])
            if len(run) <= 3:
                for ch in run:
                    add(ch)
    return terms[:max_terms]


def _parse_frontmatter(raw: str) -> tuple[dict, str]:
    m = _FM_RE.match(raw)
    if not m:
        return {}, raw
    fm_txt = m.group(1)
    body = raw[m.end():]
    meta: dict = {}
    for line in fm_txt.splitlines():
        kv = line.split(':', 1)
        if len(kv) != 2:
            continue
        k = kv[0].strip()
        v = kv[1].strip()
        if not k:
            continue
        if v.lower() in ('true', 'false'):
            meta[k] = v.lower() == 'true'
        elif v.startswith('[') and v.endswith(']'):
            meta[k] = [x.strip().strip('"\'') for x in v[1:-1].split(',') if x.strip()]
        else:
            meta[k] = v.strip('"\'')
    return meta, body


def _route_for(collection: str, slug: str) -> str:
    if collection == 'projects':
        return f'/work/{slug}/'
    if collection == 'notes':
        return f'/notes/{slug}/'
    if collection == 'sheets':
        return f'/collections/sheets/{slug}/'
    if collection == 'cats':
        return '/collections/cats/'
    if collection == 'sparks':
        return '/studio/?view=sparks'
    return '/'


def _split_markdown_cells(body: str, fallback_title: str) -> list[tuple[int, str, str]]:
    """Split markdown into heading-level chunks (cell_index, heading, text)."""
    text = (body or '').strip()
    if not text:
        return [(0, fallback_title, '')]
    parts = re.split(r'\n(?=##\s+)', text)
    cells: list[tuple[int, str, str]] = []
    for idx, part in enumerate(parts[:24]):
        p = part.strip()
        if not p:
            continue
        hm = _HEADING_RE.match(p)
        heading = hm.group(1).strip() if hm else fallback_title
        cells.append((idx, heading[:160], p[:4000]))
    return cells or [(0, fallback_title, text[:4000])]


def _make_snippet(body: str, query_terms: list[str], max_len: int = 220) -> str:
    flat = re.sub(r'\s+', ' ', (body or '').strip())
    if len(flat) <= max_len:
        return flat
    low = flat.lower()
    pos = -1
    for term in query_terms:
        idx = low.find(term)
        if idx >= 0:
            pos = idx
            break
    if pos < 0:
        return flat[:max_len].rstrip() + '…'
    start = max(0, pos - 60)
    end = min(len(flat), start + max_len)
    prefix = '…' if start > 0 else ''
    suffix = '…' if end < len(flat) else ''
    return f'{prefix}{flat[start:end].strip()}{suffix}'


class VaultIndex:
    """Thread-safe SQLite FTS5 vault index with incremental file mtime sync."""

    def __init__(self, db_path: Path):
        self.db_path = Path(db_path)
        self._lock = threading.Lock()
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._lock:
            conn = self._connect()
            try:
                conn.executescript(
                    '''
                    CREATE TABLE IF NOT EXISTS file_state (
                        path TEXT PRIMARY KEY,
                        mtime REAL NOT NULL
                    );
                    CREATE TABLE IF NOT EXISTS chunks (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        path TEXT NOT NULL,
                        collection TEXT NOT NULL,
                        slug TEXT NOT NULL,
                        title TEXT NOT NULL,
                        heading TEXT NOT NULL,
                        cell_index INTEGER NOT NULL,
                        body TEXT NOT NULL,
                        tags TEXT NOT NULL,
                        date TEXT NOT NULL,
                        lang TEXT NOT NULL,
                        visibility TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS idx_chunks_path ON chunks(path);
                    CREATE INDEX IF NOT EXISTS idx_chunks_vis ON chunks(visibility);
                    CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
                        title_idx,
                        heading_idx,
                        body_idx,
                        tags_idx,
                        content='',
                        tokenize='unicode61'
                    );
                    '''
                )
                conn.commit()
            finally:
                conn.close()

    def _delete_path_rows(self, conn: sqlite3.Connection, rel_path: str) -> None:
        rows = conn.execute('SELECT id FROM chunks WHERE path = ?', (rel_path,)).fetchall()
        for r in rows:
            conn.execute(
                'INSERT INTO chunks_fts(chunks_fts, rowid, title_idx, heading_idx, body_idx, tags_idx) '
                'VALUES("delete", ?, "", "", "", "")',
                (r['id'],),
            )
        conn.execute('DELETE FROM chunks WHERE path = ?', (rel_path,))
        conn.execute('DELETE FROM file_state WHERE path = ?', (rel_path,))

    def _insert_chunk(
        self,
        conn: sqlite3.Connection,
        *,
        path: str,
        collection: str,
        slug: str,
        title: str,
        heading: str,
        cell_index: int,
        body: str,
        tags: str,
        date: str,
        lang: str,
        visibility: str,
    ) -> None:
        cur = conn.execute(
            '''
            INSERT INTO chunks(path, collection, slug, title, heading, cell_index, body, tags, date, lang, visibility)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''',
            (path, collection, slug, title, heading, cell_index, body, tags, date, lang, visibility),
        )
        rowid = cur.lastrowid
        conn.execute(
            'INSERT INTO chunks_fts(rowid, title_idx, heading_idx, body_idx, tags_idx) VALUES (?, ?, ?, ?, ?)',
            (
                rowid,
                index_text_for_fts(title),
                index_text_for_fts(heading),
                index_text_for_fts(body),
                index_text_for_fts(tags),
            ),
        )

    def sync(self, content_root: Path, sparks_file: Path | None = None) -> int:
        """Incrementally index modified markdown entries and sparks.json."""
        updated = 0
        with self._lock:
            conn = self._connect()
            try:
                existing = {
                    row['path']: row['mtime']
                    for row in conn.execute('SELECT path, mtime FROM file_state').fetchall()
                }
                seen: set[str] = set()

                for col in ('projects', 'notes', 'cats', 'sheets'):
                    col_dir = content_root / col
                    if not col_dir.is_dir():
                        continue
                    for md in sorted(col_dir.glob('*.md')):
                        if not md.is_file():
                            continue
                        rel = f'src/content/{col}/{md.name}'
                        seen.add(rel)
                        mtime = md.stat().st_mtime
                        if existing.get(rel) == mtime:
                            continue
                        self._delete_path_rows(conn, rel)
                        raw = md.read_text(encoding='utf-8', errors='replace')
                        meta, body = _parse_frontmatter(raw)
                        slug = md.stem
                        title = str(meta.get('title') or slug)[:200]
                        is_draft = bool(meta.get('draft') is True)
                        visibility = 'private' if is_draft else 'public'
                        tags_val = meta.get('tags')
                        tags_str = ', '.join(str(t) for t in tags_val) if isinstance(tags_val, list) else str(tags_val or '')
                        date_str = str(meta.get('date') or meta.get('dateAdded') or meta.get('period') or '')[:32]
                        lang_str = str(meta.get('lang') or 'en')[:20]
                        summary_prefix = str(meta.get('summary') or '').strip()
                        for cell_idx, heading, chunk_body in _split_markdown_cells(body, title):
                            full_body = f'{summary_prefix}\n{chunk_body}'.strip() if cell_idx == 0 and summary_prefix else chunk_body
                            self._insert_chunk(
                                conn,
                                path=rel,
                                collection=col,
                                slug=slug,
                                title=title,
                                heading=heading,
                                cell_index=cell_idx,
                                body=full_body,
                                tags=tags_str,
                                date=date_str,
                                lang=lang_str,
                                visibility=visibility,
                            )
                        conn.execute('INSERT OR REPLACE INTO file_state(path, mtime) VALUES (?, ?)', (rel, mtime))
                        updated += 1

                sparks_key = 'src/data/sparks.json'
                if sparks_file and sparks_file.is_file():
                    seen.add(sparks_key)
                    s_mtime = sparks_file.stat().st_mtime
                    if existing.get(sparks_key) != s_mtime:
                        self._delete_path_rows(conn, sparks_key)
                        try:
                            sparks_data = json.loads(sparks_file.read_text(encoding='utf-8'))
                        except Exception:
                            sparks_data = []
                        if isinstance(sparks_data, list):
                            for idx, sp in enumerate(sparks_data):
                                if not isinstance(sp, dict):
                                    continue
                                txt = str(sp.get('text') or '').strip()
                                if not txt:
                                    continue
                                tags_list = sp.get('tags') if isinstance(sp.get('tags'), list) else []
                                sid = str(sp.get('id') or f'spk-{idx}')
                                self._insert_chunk(
                                    conn,
                                    path=sparks_key,
                                    collection='sparks',
                                    slug=sid,
                                    title=f'Spark ({str(sp.get("createdAt") or "")[:10]})',
                                    heading=str(sp.get('pageTitle') or 'Spark Inbox')[:120],
                                    cell_index=idx,
                                    body=txt[:2000],
                                    tags=', '.join(str(t) for t in tags_list),
                                    date=str(sp.get('createdAt') or '')[:32],
                                    lang='mixed',
                                    visibility='private',
                                )
                        conn.execute('INSERT OR REPLACE INTO file_state(path, mtime) VALUES (?, ?)', (sparks_key, s_mtime))
                        updated += 1

                for stale_path in set(existing.keys()) - seen:
                    self._delete_path_rows(conn, stale_path)
                    updated += 1

                if updated:
                    conn.commit()
            finally:
                conn.close()
        return updated

    def search(
        self,
        query: str,
        *,
        visibility: str = 'public',
        limit: int = 8,
        collections: tuple[str, ...] | None = None,
    ) -> list[dict]:
        """Search indexed chunks via FTS5 BM25 with strict SQL visibility enforcement."""
        terms = _extract_query_terms(query)
        if not terms:
            return []
        limit = max(1, min(20, int(limit or 8)))
        fts_query = ' OR '.join(f'"{t.replace(chr(34), "")}"' for t in terms if t.replace('"', ''))
        if not fts_query:
            return []

        where_clauses = ['chunks_fts MATCH ?']
        params: list[object] = [fts_query]
        if visibility != 'all':
            where_clauses.append("c.visibility = 'public'")
        if collections:
            placeholders = ','.join('?' for _ in collections)
            where_clauses.append(f'c.collection IN ({placeholders})')
            params.extend(collections)
        params.append(limit * 3)

        sql = f'''
            SELECT c.path, c.collection, c.slug, c.title, c.heading, c.cell_index,
                   c.body, c.tags, c.date, c.lang, c.visibility,
                   bm25(chunks_fts, 4.0, 2.0, 1.0, 3.0) AS rank_score
            FROM chunks_fts
            JOIN chunks c ON c.id = chunks_fts.rowid
            WHERE {' AND '.join(where_clauses)}
            ORDER BY rank_score ASC
            LIMIT ?
        '''

        with self._lock:
            conn = self._connect()
            try:
                rows = conn.execute(sql, params).fetchall()
            except sqlite3.OperationalError:
                return []
            finally:
                conn.close()

        hits: list[dict] = []
        seen_keys: set[tuple[str, int]] = set()
        for r in rows:
            key = (r['path'], int(r['cell_index']))
            if key in seen_keys:
                continue
            seen_keys.add(key)
            col = r['collection']
            slug = r['slug']
            is_draft = r['visibility'] == 'private' and col != 'sparks'
            studio_url = (
                '/studio/?view=sparks'
                if col == 'sparks'
                else f'/studio/?file={urllib.parse.quote(r["path"], safe="")}&cell={int(r["cell_index"])}'
            )
            hits.append({
                'path': r['path'],
                'collection': col,
                'kind': col,
                'slug': slug,
                'title': r['title'],
                'heading': r['heading'],
                'cellIndex': int(r['cell_index']) if col != 'sparks' else None,
                'snippet': _make_snippet(r['body'], terms),
                'tags': [t.strip() for t in str(r['tags'] or '').split(',') if t.strip()],
                'date': r['date'],
                'lang': r['lang'],
                'visibility': r['visibility'],
                'draft': is_draft,
                'route': _route_for(col, slug),
                'studioUrl': studio_url,
                'score': round(-float(r['rank_score'] or 0.0), 3),
            })
            if len(hits) >= limit:
                break
        return hits

    def suggest_wikilinks(
        self,
        text: str,
        *,
        exclude_slug: str = '',
        limit: int = 5,
    ) -> list[dict]:
        """Suggest relevant [[wikilinks]] from notes and projects using FTS5 similarity."""
        clean_exclude = (exclude_slug or '').strip().lower()
        hits = self.search(text[:1200], visibility='all', limit=max(limit * 3, 12), collections=('notes', 'projects'))
        out: list[dict] = []
        seen_slugs: set[str] = {clean_exclude} if clean_exclude else set()
        for h in hits:
            slug = h['slug']
            if slug.lower() in seen_slugs:
                continue
            seen_slugs.add(slug.lower())
            out.append({
                'slug': slug,
                'title': h['title'],
                'path': h['path'],
                'collection': h['collection'],
                'route': h['route'],
                'score': h['score'],
            })
            if len(out) >= limit:
                break
        return out


def resurface_items(
    content_root: Path,
    sparks_file: Path | None,
    memories: list[dict] | None = None,
    *,
    today: dt.date | None = None,
) -> dict:
    """Surface Memory Lane notes, stale inbox Sparks, and expired goal memories."""
    today = today or dt.date.today()
    notes_dir = content_root / 'notes'
    note_candidates: list[tuple[int, dict]] = []
    if notes_dir.is_dir():
        for md in sorted(notes_dir.glob('*.md')):
            if not md.is_file():
                continue
            raw = md.read_text(encoding='utf-8', errors='replace')
            meta, body = _parse_frontmatter(raw)
            if str(meta.get('type') or '') == 'build-log':
                continue
            date_str = str(meta.get('date') or '')[:10]
            try:
                ndate = dt.date.fromisoformat(date_str)
            except ValueError:
                continue
            age = (today - ndate).days
            if age < 3:
                continue
            priority = 10
            if ndate.month == today.month and ndate.day == today.day and ndate.year < today.year:
                priority = 100  # On This Day
            elif 6 <= age <= 8:
                priority = 80   # 1 week ago
            elif 27 <= age <= 34:
                priority = 75   # 1 month ago
            elif 80 <= age <= 100:
                priority = 70   # 3 months ago
            else:
                priority = min(60, 20 + age // 30)
            note_candidates.append((priority, {
                'path': f'src/content/notes/{md.name}',
                'slug': md.stem,
                'title': str(meta.get('title') or md.stem),
                'date': date_str,
                'kind': str(meta.get('type') or 'note'),
                'draft': bool(meta.get('draft') is True),
                'summary': str(meta.get('summary') or body.strip()[:140]).replace('\n', ' ')[:140],
                'ageDays': age,
                'route': f'/notes/{md.stem}/',
            }))
    note_candidates.sort(key=lambda pair: (-pair[0], pair[1]['date']))
    memory_lane = [item for _, item in note_candidates[:3]]

    stale_sparks: list[dict] = []
    if sparks_file and sparks_file.is_file():
        try:
            sparks_data = json.loads(sparks_file.read_text(encoding='utf-8'))
        except Exception:
            sparks_data = []
        inbox = [s for s in (sparks_data if isinstance(sparks_data, list) else []) if isinstance(s, dict) and s.get('status', 'inbox') == 'inbox']
        inbox_with_age: list[tuple[int, dict]] = []
        for s in inbox:
            ds = str(s.get('createdAt') or '')[:10]
            try:
                sd = dt.date.fromisoformat(ds)
                age = max(0, (today - sd).days)
            except ValueError:
                age = 0
            inbox_with_age.append((age, {
                'id': str(s.get('id') or ''),
                'text': str(s.get('text') or '')[:220],
                'date': ds,
                'ageDays': age,
                'tags': s.get('tags') if isinstance(s.get('tags'), list) else [],
            }))
        inbox_with_age.sort(key=lambda pair: (-pair[0], pair[1]['date']))
        stale_sparks = [item for _, item in inbox_with_age[:4]]

    stale_memories: list[dict] = []
    for m in (memories or []):
        if not isinstance(m, dict) or m.get('pinned'):
            continue
        if m.get('expired'):
            stale_memories.append(m)
            continue
        if m.get('category') == 'goal':
            ds = str(m.get('createdAt') or '')[:10]
            try:
                md = dt.date.fromisoformat(ds)
                if (today - md).days >= 30:
                    stale_memories.append(m)
            except ValueError:
                pass

    return {
        'memoryLane': memory_lane,
        'staleSparks': stale_sparks,
        'staleMemories': stale_memories[:5],
    }
