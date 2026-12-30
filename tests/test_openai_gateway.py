import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import server


class _DummyHandler:
    def __init__(self, method: str, path: str, headers: dict[str, str] | None = None, body: bytes = b''):
        self.command = method
        self.path = path
        self.headers = headers or {}
        self.rfile = io.BytesIO(body)
        self.wfile = io.BytesIO()
        self.llm_base = 'http://127.0.0.1:18080/v1'
        self.client_address = ('127.0.0.1', 50000)
        self.status_code = None
        self.resp_headers: list[tuple[str, str]] = []

    def send_response(self, code: int):
        self.status_code = code

    def send_header(self, k: str, v: str):
        self.resp_headers.append((k, v))

    def end_headers(self):
        pass

    def _client_ip(self):
        return '127.0.0.1'

    def _send_json(self, status: int, payload: dict, extra_headers=None):
        self.status_code = status
        if extra_headers:
            self.resp_headers.extend(extra_headers)
        self.wfile.write(json.dumps(payload).encode('utf-8'))

    def _read_json(self, max_bytes: int):
        return json.loads(self.rfile.read(max_bytes).decode('utf-8'))

    def header_map(self) -> dict[str, str]:
        return {k.lower(): v for k, v in self.resp_headers}

    def json_body(self) -> dict:
        return json.loads(self.wfile.getvalue().decode('utf-8'))

    # Bind handler methods from server.PortfolioHandler
    _gateway_cors_headers = server.PortfolioHandler._gateway_cors_headers
    _authorize_openai_gateway = server.PortfolioHandler._authorize_openai_gateway
    do_OPTIONS = server.PortfolioHandler.do_OPTIONS
    _handle_v1_models = server.PortfolioHandler._handle_v1_models
    _handle_v1_chat_completions = server.PortfolioHandler._handle_v1_chat_completions


class OpenAiGatewayTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self._orig_file = server.LLM_SETTINGS_FILE
        server.LLM_SETTINGS_FILE = Path(self._tmp.name) / '.llm_settings.json'
        server.reset_rate_limit_state()

    def tearDown(self):
        server.LLM_SETTINGS_FILE = self._orig_file
        self._tmp.cleanup()

    def test_disabled_by_default_returns_403(self):
        h1 = _DummyHandler('GET', '/v1/models')
        h1._handle_v1_models()
        self.assertEqual(h1.status_code, 403)
        self.assertEqual(h1.json_body()['error']['code'], 'gateway_disabled')

        h2 = _DummyHandler('POST', '/v1/chat/completions', body=b'{"messages":[{"role":"user","content":"hi"}]}')
        h2._handle_v1_chat_completions()
        self.assertEqual(h2.status_code, 403)
        self.assertEqual(h2.json_body()['error']['code'], 'gateway_disabled')

    def test_enabled_requires_valid_bearer_token(self):
        server.save_llm_settings({'openaiGatewayEnabled': True, 'openaiGatewayApiKey': 'sk-purrfolio-secret'})
        masked = server.mask_llm_settings(server.load_llm_settings())
        self.assertTrue(masked['hasOpenaiGatewayKey'])
        self.assertNotIn('openaiGatewayApiKey', masked)

        h_missing = _DummyHandler('GET', '/v1/models')
        h_missing._handle_v1_models()
        self.assertEqual(h_missing.status_code, 401)
        self.assertEqual(h_missing.json_body()['error']['code'], 'invalid_api_key')

        h_bad = _DummyHandler('GET', '/v1/models', headers={'Authorization': 'Bearer wrong'})
        h_bad._handle_v1_models()
        self.assertEqual(h_bad.status_code, 401)

    def test_models_lists_core_and_rag(self):
        server.save_llm_settings({
            'openaiGatewayEnabled': True,
            'openaiGatewayApiKey': 'sk-purrfolio-secret',
            'openaiGatewayAllowRag': True,
        })
        h = _DummyHandler('GET', '/v1/models', headers={'Authorization': 'Bearer sk-purrfolio-secret'})
        with mock.patch.object(server, 'detect_model', return_value='local-qwen'):
            h._handle_v1_models()
        self.assertEqual(h.status_code, 200)
        ids = [m['id'] for m in h.json_body()['data']]
        self.assertIn('httyc-core', ids)
        self.assertIn('httyc-rag', ids)

    def test_non_streaming_chat_ignores_tools(self):
        server.save_llm_settings({'openaiGatewayEnabled': True, 'openaiGatewayApiKey': 'sk-test'})
        payload = {
            'model': 'httyc-core',
            'stream': False,
            'messages': [{'role': 'user', 'content': 'hello noir'}],
            'tools': [{'type': 'function', 'function': {'name': 'delete_entry'}}],
        }
        h = _DummyHandler(
            'POST',
            '/v1/chat/completions',
            headers={'Authorization': 'Bearer sk-test'},
            body=json.dumps(payload).encode('utf-8'),
        )
        with mock.patch.object(server, '_call_llm_with_cfg', return_value=('Meow!', 200, '')) as m_call:
            h._handle_v1_chat_completions()
        self.assertEqual(h.status_code, 200)
        data = h.json_body()
        self.assertEqual(data['object'], 'chat.completion')
        self.assertEqual(data['choices'][0]['message']['content'], 'Meow!')
        # Verify zero tools kwargs passed
        self.assertNotIn('tools', m_call.call_args.kwargs)

    def test_streaming_chat_emits_openai_sse_done(self):
        server.save_llm_settings({'openaiGatewayEnabled': True, 'openaiGatewayApiKey': 'sk-test'})
        payload = {
            'model': 'httyc-core',
            'stream': True,
            'messages': [{'role': 'user', 'content': 'purr'}],
        }
        h = _DummyHandler(
            'POST',
            '/v1/chat/completions',
            headers={'Authorization': 'Bearer sk-test'},
            body=json.dumps(payload).encode('utf-8'),
        )
        with mock.patch.object(server, '_call_llm_with_cfg', return_value=('Purr purr!', 200, '')):
            h._handle_v1_chat_completions()
        self.assertEqual(h.status_code, 200)
        raw = h.wfile.getvalue().decode('utf-8')
        self.assertIn('chat.completion.chunk', raw)
        self.assertIn('Purr purr!', raw)
        self.assertTrue(raw.rstrip().endswith('data: [DONE]'))

    def test_multimodal_image_routes_through_vision_pipeline(self):
        server.save_llm_settings({'openaiGatewayEnabled': True, 'openaiGatewayApiKey': 'sk-test'})
        payload = {
            'model': 'httyc-core',
            'messages': [{
                'role': 'user',
                'content': [
                    {'type': 'text', 'text': 'What is in this photo?'},
                    {'type': 'image_url', 'image_url': {'url': 'data:image/png;base64,iVBORw0KGgo='}},
                ],
            }],
        }
        h = _DummyHandler(
            'POST',
            '/v1/chat/completions',
            headers={'Authorization': 'Bearer sk-test'},
            body=json.dumps(payload).encode('utf-8'),
        )
        with mock.patch.object(
            server,
            'call_llm_with_vision_pipeline',
            return_value={'raw_reply': 'A sleepy calico cat.', 'used_vision': True, 'vision_route': 'native', 'error': ''},
        ) as m_vis:
            h._handle_v1_chat_completions()
        self.assertEqual(h.status_code, 200)
        self.assertTrue(m_vis.called)
        self.assertEqual(h.json_body()['choices'][0]['message']['content'], 'A sleepy calico cat.')

    def test_options_cors_allowlist(self):
        server.save_llm_settings({
            'openaiGatewayEnabled': True,
            'openaiGatewayApiKey': 'sk-test',
            'openaiGatewayCorsOrigins': 'http://localhost:5173, http://127.0.0.1:5173',
        })
        h_ok = _DummyHandler('OPTIONS', '/v1/chat/completions', headers={'Origin': 'http://127.0.0.1:5173'})
        h_ok.do_OPTIONS()
        self.assertEqual(h_ok.status_code, 204)
        self.assertEqual(h_ok.header_map().get('access-control-allow-origin'), 'http://127.0.0.1:5173')

        h_no = _DummyHandler('OPTIONS', '/v1/chat/completions', headers={'Origin': 'https://evil.example'})
        h_no.do_OPTIONS()
        self.assertEqual(h_no.status_code, 204)
        self.assertIsNone(h_no.header_map().get('access-control-allow-origin'))


if __name__ == '__main__':
    unittest.main()
