import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import server
from vault_index import VaultIndex, resurface_items


class VaultPkmTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / 'notes').mkdir(parents=True)
        (self.root / 'projects').mkdir(parents=True)
        self.sparks = self.root / 'sparks.json'
        self.db = self.root / 'vault.sqlite'

        (self.root / 'notes' / 'public-rag.md').write_text(
            '---\ntitle: "Local LLM RAG Notes"\ndate: 2026-11-01\ntype: "engineering"\n'
            'summary: "Notes on SQLite FTS5 and hybrid retrieval."\ntags: ["RAG", "SQLite"]\ndraft: false\n---\n\n'
            '## Architecture\nHybrid retrieval uses BM25 and vector ranking for 本地知識庫.\n',
            encoding='utf-8',
        )
        (self.root / 'notes' / 'secret-draft.md').write_text(
            '---\ntitle: "Private Diary"\ndate: 2026-12-20\ntype: "diary"\n'
            'summary: "PRIVATE_DRAFT_TOKEN reflection."\ntags: ["Diary"]\ndraft: true\n---\n\n'
            'PRIVATE_DRAFT_TOKEN only visible to owner about SQLite retrieval.\n',
            encoding='utf-8',
        )
        (self.root / 'projects' / 'aheadway.md').write_text(
            '---\ntitle: "AheadWay"\ncategory: "applied-ai"\nperiod: "2025"\n'
            'summary: "SQLite edge deployment and computer vision pipeline."\ntags: ["Vision", "RAG"]\ndraft: false\n---\n\n'
            'Built an edge inference service.\n',
            encoding='utf-8',
        )
        self.sparks.write_text(json.dumps([
            {'id': 'spk-1', 'text': 'PRIVATE_SPARK_TOKEN idea about 本地知識庫', 'status': 'inbox', 'createdAt': '2026-12-20T10:00:00Z', 'tags': ['idea']},
            {'id': 'spk-2', 'text': 'Second spark to archive', 'status': 'inbox', 'createdAt': '2026-12-28T10:00:00Z', 'tags': ['diary']},
        ]), encoding='utf-8')

    def test_fts5_bilingual_and_visibility_isolation(self):
        idx = VaultIndex(self.db)
        updated = idx.sync(self.root, self.sparks)
        self.assertGreaterEqual(updated, 3)

        # Public search MUST NEVER see private drafts or sparks
        pub_hits = idx.search('SQLite PRIVATE_DRAFT_TOKEN', visibility='public', limit=10)
        pub_text = json.dumps(pub_hits)
        self.assertIn('public-rag.md', pub_text)
        self.assertNotIn('PRIVATE_DRAFT_TOKEN', pub_text)
        self.assertNotIn('PRIVATE_SPARK_TOKEN', pub_text)

        # Owner search finds BOTH English drafts and CJK sparks
        owner_draft = idx.search('PRIVATE_DRAFT_TOKEN', visibility='all', limit=5)
        self.assertEqual(len(owner_draft), 1)
        self.assertTrue(owner_draft[0]['draft'])

        owner_cjk = idx.search('本地知識庫', visibility='all', limit=5)
        paths = {h['path'] for h in owner_cjk}
        self.assertIn('src/content/notes/public-rag.md', paths)
        self.assertIn('src/data/sparks.json', paths)

    def test_suggest_wikilinks_excludes_self(self):
        idx = VaultIndex(self.db)
        idx.sync(self.root, self.sparks)
        links = idx.suggest_wikilinks('Working on SQLite FTS5 RAG retrieval today', exclude_slug='public-rag', limit=4)
        slugs = [l['slug'] for l in links]
        self.assertNotIn('public-rag', slugs)
        self.assertIn('aheadway', slugs)

    def test_resurface_memory_lane_stale_sparks_and_expired_goals(self):
        mems = [
            {'id': 'm1', 'text': 'Find AI role', 'category': 'goal', 'createdAt': '2026-10-01T00:00:00Z', 'pinned': False},
            {'id': 'm2', 'text': 'Always concise', 'category': 'style', 'createdAt': '2026-10-01T00:00:00Z', 'pinned': True},
        ]
        res = resurface_items(self.root, self.sparks, mems, today=dt.date(2026, 12, 30))
        self.assertTrue(any(n['slug'] == 'public-rag' for n in res['memoryLane']))
        self.assertEqual(res['staleSparks'][0]['id'], 'spk-1')
        self.assertEqual([m['id'] for m in res['staleMemories']], ['m1'])

    def test_typed_memory_and_audit_log(self):
        mem_file = self.root / 'memory.json'
        audit_file = self.root / 'audit.jsonl'
        with patch.object(server, 'NOIR_MEMORY_FILE', mem_file), patch.object(server, 'AGENT_AUDIT_FILE', audit_file):
            rec = server.add_noir_memory('Ship PKM v6', 'goal')
            self.assertIn('expiresAt', rec)
            loaded = server.load_noir_memory()
            self.assertEqual(loaded[0]['text'], 'Ship PKM v6')
            server.record_agent_audit('publish', 'dist/', 'Test publish', 'ok')
            entries = server.load_agent_audit(10)
            self.assertEqual(entries[0]['action'], 'publish')

    def test_pkm_endpoints_require_auth(self):
        for path in ('/api/edit/pending', '/api/edit/audit', '/api/edit/resurface', '/api/edit/suggest-links?q=test'):
            h = Mock(path=path)
            h._require_auth.return_value = False
            server.PortfolioHandler.do_GET(h)
            h._require_auth.assert_called_once()
        for path in ('/api/edit/clip-url', '/api/edit/revert'):
            h = Mock(path=path)
            h._require_auth.return_value = False
            server.PortfolioHandler.do_POST(h)
            h._require_auth.assert_called_once()

    def test_clip_url_blocks_ssrf(self):
        for bad in ('http://127.0.0.1:8000/api/health', 'http://localhost/admin', 'file:///etc/passwd'):
            with self.assertRaises(ValueError):
                server.clip_url_to_reading_note(bad)

    def test_atomic_create_entry_with_archive_spark_ids(self):
        note_rel = 'src/content/notes/compiled-test.md'
        test_content = self.root / 'src' / 'content'
        (test_content / 'notes').mkdir(parents=True, exist_ok=True)
        with (
            patch.object(server, 'ROOT', self.root),
            patch.object(server, 'CONTENT_ROOT', test_content),
            patch.object(server, 'SPARKS_FILE', self.sparks),
            patch.object(server, 'AGENT_AUDIT_FILE', self.root / 'audit.jsonl'),
            patch.object(server, 'SECURITY_FILE', self.root / 'sec.json'),
            patch.object(server, 'git_auto_commit') as gcommit,
        ):
            md = '---\ntitle: "Compiled"\ndate: 2026-12-30\ntype: "diary"\ndraft: true\n---\n\nCombined sparks.'
            res, ev, did_mut = server.execute_agent_tool(
                'create_or_update_entry',
                {'path': note_rel, 'content': md, 'archiveSparkIds': ['spk-1']},
                self.root,
            )
            self.assertFalse(did_mut)
            self.assertEqual(res['archiveSparkIds'], ['spk-1'])
            # Before approval, note does NOT exist and spk-1 is STILL inbox
            self.assertFalse((test_content / 'notes' / 'compiled-test.md').exists())
            self.assertEqual(json.loads(self.sparks.read_text())[0]['status'], 'inbox')

            # Approving saves note AND archives spk-1 atomically (leaves spk-2 in inbox)
            record = server._pending_approvals.pop(ev['approvalId'])
            out = server.execute_approved_change(record, self.root)
            self.assertTrue(out['ok'])
            self.assertEqual(out['archivedSparks'], 1)
            self.assertTrue((test_content / 'notes' / 'compiled-test.md').is_file())
            after = {s['id']: s for s in json.loads(self.sparks.read_text())}
            self.assertEqual(after['spk-1']['status'], 'grouped')
            self.assertEqual(after['spk-1']['groupedInto'], note_rel)
            self.assertEqual(after['spk-2']['status'], 'inbox')
            self.assertIn('src/data/sparks.json', gcommit.call_args.args[0])


if __name__ == '__main__':
    unittest.main()
