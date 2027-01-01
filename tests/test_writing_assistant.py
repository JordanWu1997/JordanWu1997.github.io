import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import server


class _FakeHandler:
    """Minimal HTTP handler harness exercising PortfolioHandler.do_POST routing."""

    def __init__(self, payload: dict, *, authed: bool = True, llm_enabled: bool = True):
        self._raw = json.dumps(payload).encode('utf-8')
        self.headers = {'Content-Length': str(len(self._raw)), 'Content-Type': 'application/json'}
        self.rfile = io.BytesIO(self._raw)
        self._authed = authed
        self._llm_enabled = llm_enabled
        self.llm_base = 'http://127.0.0.1:18080/v1'
        self.dist_dir = ROOT / 'dist'
        self.status = None
        self.response = None

    def _require_auth(self) -> bool:
        if not self._authed:
            self._send_json(401, {'error': 'Unauthorized'})
            return False
        return True

    def _require_llm_enabled(self) -> bool:
        if not self._llm_enabled:
            self._send_json(503, {'error': 'LLM disabled'})
            return False
        return True

    def _read_json(self, max_bytes: int):
        return json.loads(self._raw[:max_bytes].decode('utf-8'))

    def _send_json(self, code: int, data: dict):
        self.status = code
        self.response = data

    def _session_valid(self) -> bool:
        return self._authed


class WritingAssistantTests(unittest.TestCase):
    def _post(self, path: str, payload: dict, *, authed: bool = True) -> tuple[int, dict]:
        h = _FakeHandler(payload, authed=authed)
        h.path = path
        # Bind real do_POST logic via PortfolioHandler
        server.PortfolioHandler.do_POST(h)
        return h.status, h.response

    def test_btw_and_image_write_require_auth(self):
        st1, _ = self._post('/api/edit/btw', {'question': 'hello'}, authed=False)
        st2, _ = self._post('/api/edit/image-write', {'mode': 'caption', 'imageUrl': '/images/foo.jpg'}, authed=False)
        self.assertEqual(st1, 401)
        self.assertEqual(st2, 401)

    def test_ai_assist_new_actions_with_selection_and_refine(self):
        captured = []

        def fake_call_llm(base, messages, timeout=60.0, max_tokens=2048):
            captured.append(messages[-1]['content'])
            return 'Refined output.', 'test-model'

        with mock.patch.object(server, 'call_llm', side_effect=fake_call_llm):
            for action in ('grammar', 'grammar_notes', 'organize', 'continue'):
                st, res = self._post('/api/edit/ai-assist', {
                    'action': action,
                    'currentPath': 'src/content/notes/sample.md',
                    'selectedCell': 'rough draft here',
                    'selectedText': 'only this phrase',
                    'stream': False,
                })
                self.assertEqual(st, 200)
                self.assertTrue(res['ok'])
                self.assertIn(f'Action: {action}', captured[-1])
                self.assertIn('only this phrase', captured[-1])

            st_ref, res_ref = self._post('/api/edit/ai-assist', {
                'action': 'refine',
                'instruction': 'Make it shorter',
                'previousDraft': 'Previous long draft sentence here.',
                'stream': False,
            })
            self.assertEqual(st_ref, 200)
            self.assertTrue(res_ref['ok'])
            self.assertIn('Previous AI draft:', captured[-1])
            self.assertIn('Previous long draft sentence here.', captured[-1])
            self.assertIn('Make it shorter', captured[-1])

    def test_btw_read_only_with_vault_context(self):
        class _FakeVault:
            def search(self, query, *, visibility='public', limit=8, collections=None):
                return [{'title': 'RAG Notes', 'path': 'src/content/notes/rag.md', 'body': 'BM25 + cosine fusion'}]

        captured = []

        def fake_call_llm(base, messages, timeout=60.0, max_tokens=1600):
            captured.append(messages)
            return 'Consider tightening the intro.', 'test-model'

        with mock.patch.object(server, '_get_vault_index', return_value=_FakeVault()), \
             mock.patch.object(server, 'call_llm', side_effect=fake_call_llm):
            st, res = self._post('/api/edit/btw', {
                'question': 'Any clarity gaps?',
                'currentPath': 'src/content/notes/draft.md',
                'selectedCell': 'Here is my draft.',
                'selectedText': 'my draft',
                'useVaultSearch': True,
                'history': [{'role': 'user', 'content': 'Hi'}, {'role': 'assistant', 'content': 'Hello'}],
                'stream': False,
            })
        self.assertEqual(st, 200)
        self.assertTrue(res['ok'])
        self.assertEqual(len(res['vaultHits']), 1)
        sys_msg = captured[0][0]['content']
        self.assertIn('RAG Notes', sys_msg)
        self.assertIn('my draft', sys_msg)
        self.assertIn('never claim to have edited', sys_msg.lower())

    def test_image_write_rejects_path_traversal(self):
        st, res = self._post('/api/edit/image-write', {
            'mode': 'caption',
            'imageUrl': '/images/../../.env',
        })
        self.assertEqual(st, 400)
        self.assertFalse(res.get('ok', True))

    def test_image_write_resolves_valid_local_image_and_modes(self):
        with tempfile.TemporaryDirectory() as tmp:
            img_root = Path(tmp)
            img_file = img_root / 'sample.png'
            # Minimal valid 1x1 PNG bytes
            img_file.write_bytes(
                b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01'
                b'\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0'
                b'\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82'
            )
            fake_cfg = {'baseUrl': 'http://127.0.0.1:18080/v1', 'enableVision': True, 'visionMode': 'auto'}
            with mock.patch.object(server, 'IMAGES_ROOT', img_root.resolve()), \
                 mock.patch.object(server, 'load_llm_settings', return_value=fake_cfg), \
                 mock.patch.object(server, 'detect_model', return_value='test-vlm'), \
                 mock.patch.object(server, 'prepare_multimodal_messages', return_value=([{'role': 'user', 'content': 'x'}], {'route': 'native'})), \
                 mock.patch.object(server, '_call_llm_with_cfg', side_effect=[
                     ('{"alt":"Sunlit desk cat","caption":"Noir naps beside the notebook."}', 200, ''),
                     ('A quiet afternoon beside the warm sunlit window.', 200, ''),
                     ('# Whiteboard Notes\n- Item A', 200, ''),
                 ]):
                st1, r1 = self._post('/api/edit/image-write', {'mode': 'caption', 'imageUrl': '/images/sample.png'})
                self.assertEqual(st1, 200)
                self.assertEqual(r1['alt'], 'Sunlit desk cat')
                self.assertEqual(r1['caption'], 'Noir naps beside the notebook.')
                self.assertIn('![Sunlit desk cat](/images/sample.png)', r1['markdown'])
                self.assertTrue(r1['usedVision'])

                st2, r2 = self._post('/api/edit/image-write', {'mode': 'paragraph', 'imageUrl': '/images/sample.png'})
                self.assertEqual(st2, 200)
                self.assertIn('sunlit window', r2['text'])

                st3, r3 = self._post('/api/edit/image-write', {'mode': 'ocr', 'imageUrl': '/images/sample.png'})
                self.assertEqual(st3, 200)
                self.assertIn('Whiteboard Notes', r3['text'])

    def test_publish_state_auth_validation_and_toggle(self):
        st_unauth, _ = self._post('/api/edit/publish-state', {'path': 'src/content/notes/x.md', 'state': 'draft'}, authed=False)
        self.assertEqual(st_unauth, 401)
        st_bad_state, _ = self._post('/api/edit/publish-state', {'path': 'src/content/notes/x.md', 'state': 'bogus'})
        self.assertEqual(st_bad_state, 400)
        st_bad_path, _ = self._post('/api/edit/publish-state', {'path': '../../.env', 'state': 'draft'})
        self.assertEqual(st_bad_path, 400)

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            notes_dir = root / 'src' / 'content' / 'notes'
            notes_dir.mkdir(parents=True)
            note = notes_dir / 'sample-lifecycle.md'
            note.write_text('---\ntitle: "Sample"\ndate: 2026-12-30\ntype: "diary"\ndraft: true\n---\n\nHello.\n', encoding='utf-8')
            with mock.patch.object(server, 'ROOT', root.resolve()), \
                 mock.patch.object(server, 'CONTENT_ROOT', (root / 'src' / 'content').resolve()), \
                 mock.patch.object(server, 'git_auto_commit'), \
                 mock.patch.object(server, 'record_agent_audit'), \
                 mock.patch.object(server, '_get_vault_index'), \
                 mock.patch.object(server, 'run_site_build', return_value=(True, 'ok')) as m_build:
                st_pub, r_pub = self._post('/api/edit/publish-state', {
                    'path': 'src/content/notes/sample-lifecycle.md',
                    'state': 'public',
                    'rebuild': True,
                })
                self.assertEqual(st_pub, 200)
                self.assertFalse(r_pub['draft'])
                self.assertNotIn('draft:', note.read_text(encoding='utf-8'))
                self.assertEqual(m_build.call_count, 1)

                st_unpub, r_unpub = self._post('/api/edit/publish-state', {
                    'path': 'src/content/notes/sample-lifecycle.md',
                    'state': 'draft',
                    'rebuild': True,
                })
                self.assertEqual(st_unpub, 200)
                self.assertTrue(r_unpub['draft'])
                self.assertIn('draft: true', note.read_text(encoding='utf-8'))
                self.assertEqual(m_build.call_count, 2)

    def test_restore_with_rebuild(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            notes_dir = root / 'src' / 'content' / 'notes'
            notes_dir.mkdir(parents=True)
            note = notes_dir / 'rev-note.md'
            note.write_text('---\ntitle: "Rev"\n---\n\nNew body.\n', encoding='utf-8')
            with mock.patch.object(server, 'ROOT', root.resolve()), \
                 mock.patch.object(server, 'CONTENT_ROOT', (root / 'src' / 'content').resolve()), \
                 mock.patch.object(server, 'git_show_file_at', return_value='---\ntitle: "Rev"\n---\n\nOld body.\n'), \
                 mock.patch.object(server, 'git_auto_commit'), \
                 mock.patch.object(server, 'record_agent_audit'), \
                 mock.patch.object(server, '_get_vault_index'), \
                 mock.patch.object(server, 'run_site_build', return_value=(True, 'rebuilt')) as m_build:
                st, res = self._post('/api/edit/restore', {
                    'path': 'src/content/notes/rev-note.md',
                    'hash': 'abcdef1',
                    'rebuild': True,
                })
                self.assertEqual(st, 200)
                self.assertTrue(res['rebuilt'])
                self.assertTrue(res['buildOk'])
                self.assertIn('Old body.', note.read_text(encoding='utf-8'))
                m_build.assert_called_once()

    def test_image_write_uses_vlm_bridge_pipeline(self):
        with tempfile.TemporaryDirectory() as tmp:
            img_root = Path(tmp)
            img_file = img_root / 'bridge.png'
            img_file.write_bytes(
                b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01'
                b'\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0'
                b'\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82'
            )
            fake_cfg = {
                'baseUrl': 'http://127.0.0.1:18080/v1',
                'enableVision': True,
                'visionMode': 'vlm_bridge',
                'vlmBaseUrl': 'http://127.0.0.1:18081/v1',
                'vlmModel': 'qwen2.5-vl',
            }
            with mock.patch.object(server, 'IMAGES_ROOT', img_root.resolve()), \
                 mock.patch.object(server, 'load_llm_settings', return_value=fake_cfg), \
                 mock.patch.object(server, 'detect_model', return_value='core-text-llm'), \
                 mock.patch.object(
                     server,
                     'prepare_multimodal_messages',
                     return_value=([{'role': 'user', 'content': 'caption'}], {'route': 'vlm_bridge', 'vlmModel': 'qwen2.5-vl', 'injectedContext': '<image_caption>cat</image_caption>'}),
                 ), \
                 mock.patch.object(server, '_call_llm_with_cfg', return_value=('Warm sunset over Tamsui.', 200, '')):
                st, res = self._post('/api/edit/image-write', {'mode': 'paragraph', 'imageUrl': '/images/bridge.png'})
            self.assertEqual(st, 200)
            self.assertTrue(res['usedVision'])
            self.assertEqual(res['visionRoute'], 'vlm_bridge')
            self.assertEqual(res['vlmModel'], 'qwen2.5-vl')
            self.assertEqual(res['model'], 'core-text-llm')

    def test_image_write_auto_falls_back_from_text_only_core_to_vlm_bridge(self):
        with tempfile.TemporaryDirectory() as tmp:
            img_root = Path(tmp)
            img_file = img_root / 'fallback.png'
            img_file.write_bytes(
                b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01'
                b'\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0'
                b'\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82'
            )
            fake_cfg = {
                'baseUrl': 'http://127.0.0.1:18080/v1',
                'enableVision': True,
                'visionMode': 'auto',
                'vlmBaseUrl': 'http://127.0.0.1:18081/v1',
                'vlmModel': 'aux-vlm',
            }
            for first_reply in (('', 400, 'image_url is not supported'), ('I cannot see images because I am a text-only model.', 200, '')):
                with mock.patch.object(server, 'IMAGES_ROOT', img_root.resolve()), \
                     mock.patch.object(server, 'load_llm_settings', return_value=fake_cfg), \
                     mock.patch.object(server, 'detect_model', return_value='text-only-llm'), \
                     mock.patch.object(server, '_primary_vision_runtime_cache', {}), \
                     mock.patch.object(
                         server,
                         'prepare_multimodal_messages',
                         side_effect=[
                             ([{'role': 'user', 'content': 'native'}], {'route': 'native', 'canFallbackBridge': True, 'runtimeCacheKey': 'k1'}),
                             ([{'role': 'user', 'content': 'bridged'}], {'route': 'vlm_bridge', 'vlmModel': 'aux-vlm', 'injectedContext': '<image_caption>ok</image_caption>'}),
                         ],
                     ) as m_prep, \
                     mock.patch.object(server, '_call_llm_with_cfg', side_effect=[first_reply, ('Bridged paragraph ok.', 200, '')]):
                    st, res = self._post('/api/edit/image-write', {'mode': 'paragraph', 'imageUrl': '/images/fallback.png'})
                self.assertEqual(st, 200)
                self.assertEqual(res['visionRoute'], 'vlm_bridge')
                self.assertEqual(res['vlmModel'], 'aux-vlm')
                self.assertEqual(m_prep.call_count, 2)
                self.assertTrue(m_prep.call_args_list[1].kwargs.get('force_bridge'))

    def test_image_write_reports_vision_disabled(self):
        with tempfile.TemporaryDirectory() as tmp:
            img_root = Path(tmp)
            img_file = img_root / 'off.png'
            img_file.write_bytes(
                b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01'
                b'\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0'
                b'\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82'
            )
            fake_cfg = {'baseUrl': 'http://127.0.0.1:18080/v1', 'enableVision': False, 'visionMode': 'off'}
            with mock.patch.object(server, 'IMAGES_ROOT', img_root.resolve()), \
                 mock.patch.object(server, 'load_llm_settings', return_value=fake_cfg), \
                 mock.patch.object(server, 'detect_model', return_value='core-llm'), \
                 mock.patch.object(server, 'call_llm', return_value=('Filename-only guess.', 'core-llm')):
                st, res = self._post('/api/edit/image-write', {'mode': 'paragraph', 'imageUrl': '/images/off.png'})
            self.assertEqual(st, 200)
            self.assertFalse(res['usedVision'])
            self.assertEqual(res['visionRoute'], 'vision_disabled')
            self.assertIn('Vision is turned OFF', res['visionNote'])

    def test_frontmatter_autogen_schema_and_sanitizer(self):
        # Sanitizer strips code fences and --- delimiters cleanly
        raw = '```yaml\n---\ntitle: "Clean Note"\ndate: 2026-12-31\ntags: ["AI", "Astro"]\n---\n```'
        cleaned = server._clean_generated_frontmatter_yaml(raw)
        self.assertEqual(cleaned, 'title: "Clean Note"\ndate: 2026-12-31\ntags: ["AI", "Astro"]')

        # Each collection gets its exact Astro Zod schema rules in /api/edit/ai-assist action=frontmatter
        cases = [
            ('src/content/notes/2026-12-31.md', ['engineering', 'build-log', 'movie', 'book', 'diary', 'zh-Hant', 'bilingual', 'summary', 'tags', 'date', 'draft']),
            ('src/content/projects/demo.md', ['applied-ai', 'side-project', 'astrophysics', 'coursework', 'period', 'highlights', 'diagram', 'featured', 'order']),
            ('src/content/cats/nap.md', ['album', 'caption', 'image', 'catName', 'date', 'tags']),
            ('src/content/sheets/prelude.md', ['composer', 'instrument', 'difficulty', 'pages', 'practiceNotes', 'dateAdded', 'tags']),
        ]
        for rel_path, expected_tokens in cases:
            captured_msgs = []

            def fake_call_llm(llm_base, messages, **kwargs):
                captured_msgs.append(messages)
                return ('```yaml\n---\ntitle: "Generated"\n---\n```', 'fixture-llm')

            with mock.patch.object(server, 'call_llm', side_effect=fake_call_llm):
                st, res = self._post('/api/edit/ai-assist', {
                    'action': 'frontmatter',
                    'currentPath': rel_path,
                    'selectedCell': 'title: ""\ndraft: true',
                    'currentContent': 'Body content describing the entry.',
                    'stream': False,
                })
            self.assertEqual(st, 200, f'Expected 200 for {rel_path}')
            self.assertTrue(res['ok'])
            self.assertEqual(res['reply'], 'title: "Generated"')
            user_prompt = captured_msgs[-1][-1]['content']
            for tok in expected_tokens:
                self.assertIn(tok, user_prompt, f'Expected schema token {tok!r} for {rel_path}')


if __name__ == '__main__':
    unittest.main()
