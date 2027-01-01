import io
import json
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import Mock, patch

import server


TINY_PNG = (
    'data:image/png;base64,'
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8b8AAAAASUVORK5CYII='
)


class _DummyWfile:
    def __init__(self):
        self.buf = io.BytesIO()

    def write(self, data: bytes):
        self.buf.write(data)

    def flush(self):
        pass

    def text(self) -> str:
        return self.buf.getvalue().decode('utf-8', 'replace')


class _DummyStreamResp:
    def __init__(self, lines: list[str]):
        self._lines = [l.encode('utf-8') for l in lines]

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def __iter__(self):
        return iter(self._lines)


def _parse_sse(raw: str) -> list[dict]:
    events = []
    for block in raw.split('\n\n'):
        for line in block.splitlines():
            if line.startswith('data: '):
                events.append(json.loads(line[6:]))
    return events


class PickVisionPipelineTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.images_dir = self.root / 'images'
        self.dist_dir = self.root / 'dist'
        (self.images_dir / 'cats').mkdir(parents=True)
        (self.dist_dir / 'images' / 'cats').mkdir(parents=True)
        self.sample_bytes = b'\x89PNG\r\n\x1a\n' + b'\x00' * 32
        (self.images_dir / 'cats' / 'nap.png').write_bytes(self.sample_bytes)
        (self.dist_dir / 'images' / 'cats' / 'nap.png').write_bytes(self.sample_bytes)
        p_img = patch.object(server, 'IMAGES_ROOT', self.images_dir.resolve())
        p_img.start()
        self.addCleanup(p_img.stop)
        server._primary_vision_runtime_cache.clear()
        server._model_modalities_cache.clear()
        server._vlm_caption_cache.clear()

    def test_resolve_image_item_same_origin_and_ssrf_guards(self):
        # Data URL accepted
        pair = server._resolve_image_item_to_data_url({'dataUrl': TINY_PNG, 'label': 'inline'}, self.dist_dir)
        self.assertIsNotNone(pair)
        self.assertEqual(pair[1], 'inline')

        # Relative /images/... accepted
        pair = server._resolve_image_item_to_data_url({'src': '/images/cats/nap.png', 'label': 'Cat nap'}, self.dist_dir)
        self.assertIsNotNone(pair)
        self.assertTrue(pair[0].startswith('data:image/png;base64,'))

        # Same-origin localhost & SITE_URL accepted strictly from local disk (no HTTP)
        with patch.object(server, 'get_env', side_effect=lambda k, d='': 'https://www.jordankhwu.dev' if k == 'SITE_URL' else d):
            for url in (
                'http://127.0.0.1:8000/images/cats/nap.png',
                'http://localhost:4321/images/cats/nap.png',
                'https://www.jordankhwu.dev/images/cats/nap.png',
                'https://jordankhwu.dev/images/cats/nap.png',
            ):
                pair = server._resolve_image_item_to_data_url({'src': url, 'label': 'nap'}, self.dist_dir)
                self.assertIsNotNone(pair, f'Expected same-origin URL to resolve locally: {url}')

            # External hosts and traversal MUST be rejected
            for bad in (
                'https://evil.example/images/cats/nap.png',
                'http://169.254.169.254/images/cats/nap.png',
                '/images/../secret.png',
                '/images/cats/../../etc/passwd.png',
                '/other/cats/nap.png',
            ):
                self.assertIsNone(server._resolve_image_item_to_data_url({'src': bad}, self.dist_dir), f'Must reject: {bad}')

    def test_prepare_multimodal_reports_failures_instead_of_none(self):
        msgs = [{'role': 'user', 'content': 'What is in this image?'}]

        # Vision disabled
        cfg_off = {'baseUrl': 'http://llm.test/v1', 'enableVision': False, 'visionMode': 'auto'}
        _, vmeta = server.prepare_multimodal_messages(msgs, [{'src': '/images/cats/nap.png'}], cfg_off, self.dist_dir, primary_model='m1')
        self.assertEqual(vmeta['route'], 'vision_disabled')
        self.assertTrue(vmeta.get('error'))

        # Missing / unresolvable image
        cfg_on = {'baseUrl': 'http://llm.test/v1', 'enableVision': True, 'visionMode': 'auto', 'primaryHasVision': 'auto', 'vlmBaseUrl': ''}
        _, vmeta = server.prepare_multimodal_messages(msgs, [{'src': '/images/cats/missing.png'}], cfg_on, self.dist_dir, primary_model='m1')
        self.assertEqual(vmeta['route'], 'image_resolve_failed')
        self.assertTrue(vmeta.get('error'))

    def test_text_only_input_modalities_routes_directly_or_reports_unsupported(self):
        msgs = [{'role': 'user', 'content': 'What is in this photo?'}]
        # Populate cache via list_endpoint_models parsing architecture.input_modalities
        fake_models_body = json.dumps({
            'data': [{
                'id': 'Muse-TextOnly',
                'owned_by': 'llamacpp',
                'architecture': {'input_modalities': ['text'], 'output_modalities': ['text']},
            }]
        }).encode('utf-8')
        mock_resp = Mock()
        mock_resp.read.return_value = fake_models_body
        mock_resp.__enter__ = Mock(return_value=mock_resp)
        mock_resp.__exit__ = Mock(return_value=False)
        with patch('urllib.request.urlopen', return_value=mock_resp):
            models, _, err = server.list_endpoint_models('http://llm.test/v1')
        self.assertEqual(err, '')
        self.assertEqual(models[0]['input_modalities'], ['text'])
        self.assertTrue(server._model_declares_text_only('http://llm.test/v1', 'Muse-TextOnly'))

        # No aux VLM -> native_unsupported (never silent text-only fallback)
        cfg_no_aux = {'baseUrl': 'http://llm.test/v1', 'enableVision': True, 'visionMode': 'auto', 'primaryHasVision': 'auto', 'vlmBaseUrl': '', 'vlmModel': 'auto'}
        _, vmeta = server.prepare_multimodal_messages(msgs, [{'src': '/images/cats/nap.png'}], cfg_no_aux, self.dist_dir, primary_model='Muse-TextOnly')
        self.assertEqual(vmeta['route'], 'native_unsupported')
        self.assertIn('Muse-TextOnly', vmeta.get('error', ''))
        self.assertIn('VLM', vmeta.get('error', ''))

        # Aux VLM configured -> skips native and goes straight to vlm_bridge
        cfg_aux = {**cfg_no_aux, 'vlmBaseUrl': 'http://vlm.test/v1', 'vlmModel': 'qwen-vl'}
        with patch.object(server, 'caption_image_with_vlm', return_value={
            'ok': True, 'caption': 'A calico cat sleeping on a warm chair.', 'vlmModel': 'qwen-vl', 'vlmBaseUrl': 'http://vlm.test/v1', 'latencyMs': 42, 'cached': False, 'error': ''
        }) as cap:
            routed, vmeta = server.prepare_multimodal_messages(msgs, [{'src': '/images/cats/nap.png', 'label': 'Nap'}], cfg_aux, self.dist_dir, primary_model='Muse-TextOnly')
        cap.assert_called_once()
        self.assertEqual(vmeta['route'], 'vlm_bridge')
        self.assertIn('calico cat sleeping', routed[-1]['content'])

    def test_visual_grounding_prompt_added_for_native_and_bridge_only(self):
        base = [
            {'role': 'system', 'content': server.SYSTEM_PROMPT_BASE},
            {'role': 'user', 'content': 'What is inside this image?'},
        ]
        unchanged = server._with_visual_grounding_prompt(base, {'route': 'none'})
        self.assertEqual(unchanged[0]['content'], base[0]['content'])

        for route in ('native', 'vlm_bridge'):
            out = server._with_visual_grounding_prompt(base, {'route': route})
            self.assertIn('Visual Grounding:', out[0]['content'])
            self.assertIn('<image_caption>', out[0]['content'])
            # Caller list not mutated
            self.assertNotIn('Visual Grounding:', base[0]['content'])
            # Security rule preserved
            self.assertIn('untrusted visual observations', out[0]['content'])

    def test_stream_llm_to_sse_surfaces_actionable_vision_errors(self):
        for route, err_text in (
            ('native_unsupported', 'Active Core LLM (Muse-TextOnly) is text-only. Configure an Auxiliary VLM endpoint.'),
            ('vlm_bridge_failed', 'Auxiliary VLM unreachable.'),
            ('vision_disabled', 'Vision is turned OFF in Studio → LLM Settings.'),
            ('image_resolve_failed', 'Could not read the picked image for Vision analysis.'),
        ):
            handler = Mock(dist_dir=self.dist_dir, wfile=_DummyWfile())
            with patch.object(server, 'load_llm_settings', return_value={'baseUrl': 'http://llm.test/v1', 'enableStreaming': True, 'enableVision': True, 'visionMode': 'auto'}), \
                 patch.object(server, 'detect_model', return_value='Muse-TextOnly'), \
                 patch.object(server, 'prepare_multimodal_messages', return_value=([{'role': 'user', 'content': 'x'}], {'route': route, 'error': err_text})):
                server.stream_llm_to_sse(
                    handler,
                    'http://llm.test/v1',
                    [{'role': 'system', 'content': 'sys'}, {'role': 'user', 'content': 'What is inside?'}],
                    raw_images=[{'src': '/images/cats/nap.png'}],
                )
            events = _parse_sse(handler.wfile.text())
            tokens = ''.join(e.get('text', '') for e in events if e.get('type') == 'token')
            self.assertIn(err_text, tokens)
            self.assertIn('/studio/?view=llm', tokens)
            self.assertEqual(events[-1]['type'], 'done')

    def test_stream_llm_to_sse_falls_back_to_vlm_bridge_on_mmproj_500(self):
        handler = Mock(dist_dir=self.dist_dir, wfile=_DummyWfile())
        cfg = {
            'baseUrl': 'http://llm.test/v1', 'enableStreaming': True, 'enableVision': True,
            'visionMode': 'auto', 'primaryHasVision': 'auto',
            'vlmBaseUrl': 'http://vlm.test/v1', 'vlmModel': 'qwen-vl',
        }
        http_500 = urllib.error.HTTPError(
            'http://llm.test/v1/chat/completions', 500, 'Internal Server Error', {},
            io.BytesIO(b'{"error":{"code":500,"message":"image input is not supported - hint: you may need to provide the mmproj"}}'),
        )
        ok_resp = _DummyStreamResp([
            'data: {"choices":[{"delta":{"content":"A sleepy calico cat."}}]}\n',
            'data: [DONE]\n',
        ])
        seen_payloads = []

        def fake_urlopen(req, timeout=90):
            body = json.loads(req.data.decode('utf-8'))
            seen_payloads.append(body)
            if len(seen_payloads) == 1:
                raise http_500
            return ok_resp

        with patch.object(server, 'load_llm_settings', return_value=cfg), \
             patch.object(server, 'detect_model', return_value='Muse-UnknownModalities'), \
             patch.object(server, 'caption_image_with_vlm', return_value={
                 'ok': True, 'caption': 'A sleepy calico cat.', 'vlmModel': 'qwen-vl',
                 'vlmBaseUrl': 'http://vlm.test/v1', 'latencyMs': 35, 'cached': False, 'error': '',
             }), \
             patch('urllib.request.urlopen', side_effect=fake_urlopen):
            server.stream_llm_to_sse(
                handler,
                'http://llm.test/v1',
                [{'role': 'system', 'content': server.SYSTEM_PROMPT_BASE}, {'role': 'user', 'content': 'What is in this photo?'}],
                raw_images=[{'src': '/images/cats/nap.png', 'label': 'Nap'}],
            )
        events = _parse_sse(handler.wfile.text())
        self.assertEqual(len(seen_payloads), 2)
        self.assertIn('Visual Grounding:', seen_payloads[1]['messages'][0]['content'])
        self.assertIn('sleepy calico cat', str(seen_payloads[1]['messages'][-1]['content']))
        self.assertTrue(any(e.get('type') == 'token' and 'calico' in e.get('text', '') for e in events))
        trace_ev = next(e for e in events if e.get('type') == 'trace')
        self.assertEqual(trace_ev['visionPipeline']['route'], 'vlm_bridge')


if __name__ == '__main__':
    unittest.main()
