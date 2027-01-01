import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { publishedEntries } from '../../lib/publication.js';
import rawPalaceRooms from '../../data/palace-rooms.json';

interface PalaceShelf {
  id: string;
  title: string;
  keywords: string[];
}

interface PalaceRoom {
  id: string;
  title: string;
  icon: string;
  color: string;
  wing: 'public' | 'private';
  summary: string;
  keywords: string[];
  shelves?: PalaceShelf[];
  anchorX: number;
  anchorY: number;
}

const PUBLIC_ROOMS: PalaceRoom[] = (rawPalaceRooms as PalaceRoom[]).filter((r) => r.wing === 'public');
const PUBLIC_ROOM_IDS = new Set(PUBLIC_ROOMS.map((r) => r.id));

function kwScore(hay: string, kw: string): number {
  const k = kw.toLowerCase().trim();
  if (!k || !hay) return 0;
  if (/[\u3400-\u9fff]/.test(k)) return hay.includes(k) ? 2 : 0;
  const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?<![a-z0-9])${esc}(?![a-z0-9])`);
  if (re.test(hay)) return 2;
  return k.length >= 5 && hay.includes(k) ? 1 : 0;
}

function classifyPublicRoom(opts: {
  explicit?: string;
  group: string;
  title: string;
  tags: string[];
  summary: string;
}): string {
  if (opts.explicit && PUBLIC_ROOM_IDS.has(opts.explicit)) return opts.explicit;
  if (opts.group === 'cat') return PUBLIC_ROOM_IDS.has('cats-home') ? 'cats-home' : PUBLIC_ROOMS[0]?.id || 'platform-eng';
  if (opts.group === 'sheet') return PUBLIC_ROOM_IDS.has('culture-shelf') ? 'culture-shelf' : PUBLIC_ROOMS[0]?.id || 'platform-eng';
  if (opts.group === 'build-log') return PUBLIC_ROOM_IDS.has('platform-eng') ? 'platform-eng' : PUBLIC_ROOMS[0]?.id || 'platform-eng';

  const tLow = opts.title.toLowerCase();
  const tagsLow = opts.tags.join(' ').toLowerCase();
  const sumLow = opts.summary.toLowerCase();
  let best = '';
  let bestScore = 0;
  for (const room of PUBLIC_ROOMS) {
    let score = 0;
    for (const kw of room.keywords || []) {
      score += kwScore(tLow, kw) * 3;
      score += kwScore(tagsLow, kw) * 3;
      score += kwScore(sumLow, kw);
    }
    if (score > bestScore) {
      bestScore = score;
      best = room.id;
    }
  }
  if (best && bestScore >= 3) return best;
  if (opts.group === 'project' && PUBLIC_ROOM_IDS.has('ai-llm')) return 'ai-llm';
  return PUBLIC_ROOM_IDS.has('platform-eng') ? 'platform-eng' : PUBLIC_ROOMS[0]?.id || 'platform-eng';
}

function classifyPublicShelf(roomId: string, opts: {
  explicit?: string;
  group: string;
  title: string;
  tags: string[];
  summary: string;
}): string {
  const room = PUBLIC_ROOMS.find((r) => r.id === roomId);
  const shelves = room?.shelves || [];
  if (!shelves.length) return '';
  if (opts.explicit && shelves.some((s) => s.id === opts.explicit)) return opts.explicit;
  if (opts.group === 'build-log' && shelves.some((s) => s.id === 'build-logs')) return 'build-logs';
  if (opts.group === 'sheet' && shelves.some((s) => s.id === 'music-sheets')) return 'music-sheets';
  if (opts.group === 'cat' && shelves.some((s) => s.id === 'albums')) return 'albums';
  const tLow = opts.title.toLowerCase();
  const tagsLow = opts.tags.join(' ').toLowerCase();
  const sumLow = opts.summary.toLowerCase();
  let best = '';
  let bestScore = 0;
  for (const sh of shelves) {
    let sc = 0;
    for (const kw of sh.keywords || []) {
      sc += kwScore(tLow, kw) * 3;
      sc += kwScore(tagsLow, kw) * 3;
      sc += kwScore(sumLow, kw);
    }
    if (sc > bestScore) {
      bestScore = sc;
      best = sh.id;
    }
  }
  return bestScore > 0 && best ? best : shelves[0].id;
}

interface GraphNode {
  id: string;
  label: string;
  group: 'project' | 'note' | 'build-log' | 'sheet' | 'cat' | 'tag';
  url: string;
  summary: string;
  image?: string;
  tags?: string[];
  degree?: number;
  roomId?: string;
  shelfId?: string;
}

interface GraphEdge {
  source: string;
  target: string;
  kind: 'link' | 'tag';
}

export const GET: APIRoute = async () => {
  const [projects, notes, cats, sheets] = await Promise.all([
    getCollection('projects').then(publishedEntries),
    getCollection('notes').then(publishedEntries),
    getCollection('cats'),
    getCollection('sheets'),
  ]);

  const nodes: GraphNode[] = [];
  const nodeIds = new Set<string>();
  const edges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();

  const addNode = (n: GraphNode) => {
    if (nodeIds.has(n.id)) return;
    nodeIds.add(n.id);
    nodes.push(n);
  };

  const addEdge = (a: string, b: string, kind: 'link' | 'tag') => {
    if (a === b || !nodeIds.has(a) || !nodeIds.has(b)) return;
    const key = a < b ? `${a}|${b}|${kind}` : `${b}|${a}|${kind}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ source: a, target: b, kind });
  };

  // Track tags -> node IDs for organic topic clustering
  const tagMap = new Map<string, { label: string; members: string[] }>();
  const registerTags = (nodeId: string, tags: string[]) => {
    for (const raw of tags || []) {
      const clean = raw.trim();
      if (!clean) continue;
      const norm = clean.toLowerCase();
      if (!tagMap.has(norm)) tagMap.set(norm, { label: clean, members: [] });
      const entry = tagMap.get(norm)!;
      if (!entry.members.includes(nodeId)) entry.members.push(nodeId);
    }
  };

  // 1. Projects
  for (const p of projects) {
    const id = `work:${p.id}`;
    const roomId = classifyPublicRoom({
      explicit: p.data.room,
      group: 'project',
      title: p.data.title,
      tags: p.data.tags,
      summary: p.data.summary,
    });
    addNode({
      id,
      label: p.data.title,
      group: 'project',
      url: `/work/${p.id}/`,
      summary: p.data.summary,
      image: p.data.image,
      tags: p.data.tags,
      roomId,
      shelfId: classifyPublicShelf(roomId, {
        explicit: p.data.shelf,
        group: 'project',
        title: p.data.title,
        tags: p.data.tags,
        summary: p.data.summary,
      }),
    });
    registerTags(id, [...p.data.tags, p.data.category]);
  }

  // 2. Notes
  for (const n of notes) {
    const id = `note:${n.id}`;
    const grp = n.data.type === 'build-log' ? 'build-log' : 'note';
    const roomId = classifyPublicRoom({
      explicit: n.data.room,
      group: grp,
      title: n.data.title,
      tags: n.data.tags,
      summary: n.data.summary,
    });
    addNode({
      id,
      label: n.data.title,
      group: grp,
      url: `/notes/${n.id}/`,
      summary: n.data.summary,
      tags: n.data.tags,
      roomId,
      shelfId: classifyPublicShelf(roomId, {
        explicit: n.data.shelf,
        group: grp,
        title: n.data.title,
        tags: n.data.tags,
        summary: n.data.summary,
      }),
    });
    registerTags(id, [...n.data.tags, n.data.type]);
  }

  // 3. Music Sheets
  for (const s of sheets) {
    const id = `sheet:${s.id}`;
    const roomId = classifyPublicRoom({
      explicit: s.data.room,
      group: 'sheet',
      title: s.data.title,
      tags: s.data.tags,
      summary: s.data.composer,
    });
    addNode({
      id,
      label: s.data.title,
      group: 'sheet',
      url: `/collections/sheets/${s.id}/`,
      summary: `${s.data.composer} · ${s.data.instrument} (${s.data.difficulty})`,
      image: s.data.pages[0],
      tags: s.data.tags,
      roomId,
      shelfId: classifyPublicShelf(roomId, {
        explicit: s.data.shelf,
        group: 'sheet',
        title: s.data.title,
        tags: s.data.tags,
        summary: s.data.composer,
      }),
    });
    registerTags(id, [...s.data.tags, s.data.instrument, 'music']);
  }

  // 4. Cat Albums (group by album name so albums stay neat)
  const albums = new Map<string, typeof cats>();
  for (const c of cats) {
    const alb = c.data.album || 'Everyday';
    if (!albums.has(alb)) albums.set(alb, []);
    albums.get(alb)!.push(c);
  }
  for (const [albumName, list] of albums.entries()) {
    const slug = albumName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const id = `cat:${slug}`;
    const roomId = classifyPublicRoom({
      group: 'cat',
      title: albumName,
      tags: ['cats'],
      summary: '',
    });
    addNode({
      id,
      label: `Cats · ${albumName}`,
      group: 'cat',
      url: '/collections/cats/',
      summary: `${list.length} snapshot${list.length === 1 ? '' : 's'} in the ${albumName} album.`,
      image: list[0]?.data.image,
      tags: ['cats', albumName],
      roomId,
      shelfId: classifyPublicShelf(roomId, {
        group: 'cat',
        title: albumName,
        tags: ['cats'],
        summary: '',
      }),
    });
    registerTags(id, ['cats', 'life']);
  }

  // 5. Explicit Markdown links (/work/<slug>, /notes/<slug>, /collections/sheets/<slug>) & [[wikilinks]]
  const extractLinks = (srcId: string, body: string) => {
    const routeRe = /\/(work|notes|collections\/sheets)\/([a-zA-Z0-9_-]+)/g;
    let m: RegExpExecArray | null;
    while ((m = routeRe.exec(body)) !== null) {
      const [, kind, slug] = m;
      const prefix = kind === 'work' ? 'work' : kind === 'notes' ? 'note' : 'sheet';
      addEdge(srcId, `${prefix}:${slug}`, 'link');
    }
    const wikiRe = /\[\[([a-zA-Z0-9_-]+)\]\]/g;
    while ((m = wikiRe.exec(body)) !== null) {
      const slug = m[1];
      for (const prefix of ['work', 'note', 'sheet']) {
        if (nodeIds.has(`${prefix}:${slug}`)) addEdge(srcId, `${prefix}:${slug}`, 'link');
      }
    }
  };

  for (const p of projects) extractLinks(`work:${p.id}`, p.body || '');
  for (const n of notes) extractLinks(`note:${n.id}`, n.body || '');
  for (const s of sheets) extractLinks(`sheet:${s.id}`, s.body || '');

  // Connect System Engineering Hub node to all build logs & flagship AI architecture
  addNode({
    id: 'hub:engineering',
    label: 'System Architecture, SOP & Roadmap',
    group: 'build-log',
    url: '/engineering/',
    summary: 'Central hub for this website’s architecture, AI agentic loop, Dual-Track PC & Phone SOP, ADRs, build logs, and roadmap.',
    tags: ['Architecture', 'SOP', 'Agentic AI', 'Pipeline'],
    roomId: PUBLIC_ROOM_IDS.has('platform-eng') ? 'platform-eng' : PUBLIC_ROOMS[0]?.id,
    shelfId: 'architecture-ops',
  });
  registerTags('hub:engineering', ['Architecture', 'SOP', 'Agentic AI', 'Pipeline']);
  for (const n of notes) {
    if (n.data.type === 'build-log' || n.id === 'building-an-agent-native-portfolio') {
      addEdge('hub:engineering', `note:${n.id}`, 'link');
    }
  }
  if (nodeIds.has('work:local-llm-rag-agentic')) {
    addEdge('hub:engineering', 'work:local-llm-rag-agentic', 'link');
  }

  // Connect build log naturally to flagship work & engineering notes
  if (nodeIds.has('note:build-log-2026-12-24-agent-cowork-studio')) {
    addEdge('note:build-log-2026-12-24-agent-cowork-studio', 'note:building-an-agent-native-portfolio', 'link');
    addEdge('note:build-log-2026-12-24-agent-cowork-studio', 'work:local-llm-rag-agentic', 'link');
    addEdge('note:build-log-2026-12-24-agent-cowork-studio', 'cat:everyday', 'link');
    addEdge('note:build-log-2026-12-24-agent-cowork-studio', 'sheet:romance-anonimo', 'link');
  }
  if (nodeIds.has('note:building-an-agent-native-portfolio')) {
    addEdge('note:building-an-agent-native-portfolio', 'work:local-llm-rag-agentic', 'link');
    addEdge('note:building-an-agent-native-portfolio', 'work:llm-application', 'link');
  }
  if (nodeIds.has('note:interstellar-rewatch')) {
    addEdge('note:interstellar-rewatch', 'work:protoplanetary-disk-substructure', 'link');
  }

  // 6. Add Topic Hub nodes for tags shared by >= 2 items
  for (const [norm, info] of tagMap.entries()) {
    if (info.members.length < 2) continue;
    const tagId = `tag:${norm.replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')}`;
    addNode({
      id: tagId,
      label: `#${info.label}`,
      group: 'tag',
      url: info.members.some((m) => m.startsWith('work:')) ? '/work/' : '/notes/',
      summary: `Topic shared across ${info.members.length} entries.`,
    });
    for (const member of info.members) {
      addEdge(member, tagId, 'tag');
    }
  }

  // Compute node degree for visual sizing
  const deg = new Map<string, number>();
  for (const e of edges) {
    deg.set(e.source, (deg.get(e.source) || 0) + 1);
    deg.set(e.target, (deg.get(e.target) || 0) + 1);
  }
  for (const n of nodes) n.degree = deg.get(n.id) || 0;

  // Export public room metadata ONLY (private rooms/drafts/sparks/memories never enter static dist/)
  const publicRoomsOut = PUBLIC_ROOMS.map(({ keywords: _kw, shelves, ...rest }) => ({
    ...rest,
    shelves: (shelves || []).map(({ id, title }) => ({ id, title })),
  }));

  return new Response(JSON.stringify({ nodes, edges, rooms: publicRoomsOut }, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
