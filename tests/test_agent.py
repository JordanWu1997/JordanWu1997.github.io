import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import server


class AgentTests(unittest.TestCase):
    def test_owner_ask_is_public(self):
        handler = Mock(path='/api/chat', dist_dir=Path('/unused'))
        handler._session_valid.return_value = True
        handler._read_json.return_value = {'stream': True, 'messages': [{'role':'user','content':'Who is Jordan?'}]}
        with patch.object(server, 'allow_request', return_value=True), \
             patch.object(server, 'load_llm_settings', return_value={}), \
             patch.object(server, 'load_portfolio_context', return_value='Public biography'), \
             patch.object(server, 'search_private_vault', side_effect=AssertionError('Private lookup')), \
             patch.object(server, 'format_memory_prompt_block', side_effect=AssertionError('Owner memory')), \
             patch.object(server, 'stream_llm_to_sse') as stream:
            server.PortfolioHandler.do_POST(handler)
            stream.assert_called_once()
            self.assertEqual(stream.call_args.kwargs['trace_meta']['citations'], [])

    def test_review_copy(self):
        with tempfile.TemporaryDirectory() as root, patch.object(server, 'git_auto_commit'), patch.object(server, 'run_site_build') as build:
            copy = Path(root) / 'copy.json'
            copy.write_text('{"heroIntro":"Old"}')
            with patch.object(server, 'SITE_COPY_FILE', copy):
                def propose():
                    result, event, changed = server.execute_agent_tool('update_site_copy', {'updates':[{'path':'heroIntro','value':'New'}]}, Path(root))
                    self.assertFalse(changed)
                    self.assertIn(json.loads(copy.read_text())['heroIntro'], event['diff'])
                    self.assertIn('New', event['diff'])
                    return server._pending_approvals.pop(event['approvalId'])
                proposal = propose()
                self.assertEqual(json.loads(copy.read_text())['heroIntro'], 'Old')
                copy.write_text('{"heroIntro":"Manual"}')
                with self.assertRaises(ValueError):
                    server.execute_approved_change(proposal, Path(root))
                self.assertEqual(json.loads(copy.read_text())['heroIntro'], 'Manual')
                server.execute_approved_change(propose(), Path(root))
                self.assertEqual(json.loads(copy.read_text())['heroIntro'], 'New')
                _, no_edit, changed = server.execute_agent_tool(
                    'update_site_copy', {'updates': [{'path': 'heroIntro', 'value': 'New'}]}, Path(root))
                self.assertIsNone(no_edit)
                self.assertFalse(changed)
                build.assert_not_called()

    def test_project_matches_published_snapshot(self):
        with tempfile.TemporaryDirectory() as temp:
            dist = Path(temp)
            (dist / 'api').mkdir()
            (dist / 'api/projects.json').write_text('{"demo":"Live description"}')
            result = server.handle_mcp_tool_call('get_project', {'slug':'demo'}, dist)
            self.assertEqual(result['markdown'], 'Live description')
            self.assertEqual(server.handle_mcp_tool_call('get_project', {}, dist)['availableSlugs'], ['demo'])
            self.assertIn('error', server.handle_mcp_tool_call('get_project', {'slug':'unpublished'}, dist))

    def test_build_failure_keeps_previous_site(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(server, 'ROOT', Path(temp)), patch.object(server.subprocess, 'run') as run:
            live = Path(temp) / 'dist'
            live.mkdir()
            (live / 'index.html').write_text('Existing')
            def fail_build(args, **kwargs):
                out = Path(kwargs['env']['PORTFOLIO_BUILD_DIR'])
                out.mkdir(exist_ok=True)
                (out / 'index.html').write_text('Incomplete')
                return Mock(returncode=1, stdout='', stderr='Failed')
            run.side_effect = fail_build
            self.assertFalse(server.run_site_build()[0])
            run.assert_called_once()
            self.assertEqual((live / 'index.html').read_text(), 'Existing')
            self.assertIn('Failed', server.run_site_build()[1])

    def test_owner_tool_loop(self):
        import io
        from contextlib import ExitStack
        with tempfile.TemporaryDirectory() as temp, ExitStack() as stack:
            target = Path(temp) / 'site-copy.json'
            target.write_text('{"heroIntro":"Initial bio"}')
            stack.enter_context(patch.object(server, 'SITE_COPY_FILE', target))
            stack.enter_context(patch.object(server, 'load_llm_settings', return_value={'baseUrl':'http://test','maxAgentSteps':1}))
            stack.enter_context(patch.object(server, 'detect_model', return_value='fixture'))
            stack.enter_context(patch.object(server, 'format_memory_prompt_block', return_value=''))
            stack.enter_context(patch.object(server, '_build_headers', return_value={}))
            provider = stack.enter_context(patch.object(server.urllib.request, 'urlopen'))
            build = stack.enter_context(patch.object(server, 'run_site_build'))
            def ask(name, args, owner=True):
                handler = Mock(dist_dir=Path(temp), wfile=io.BytesIO())
                handler._session_valid.side_effect = [True, owner]
                call = {'id':'1','type':'function','function':{'name':name, 'arguments':args}}
                answer = {'choices':[{'message':{'tool_calls':[call]}}]}
                provider.return_value.__enter__.return_value.read.return_value = json.dumps(answer).encode()
                server.run_agent_crud_sse(handler, '', [{'role':'user','content':'Shorten my bio'}], {})
                events = [json.loads(line[6:]) for line in handler.wfile.getvalue().decode().splitlines() if line.startswith('data: ')]
                self.assertEqual(events[-1]['type'], 'done', events)
                self.assertEqual(json.loads(target.read_text())['heroIntro'], 'Initial bio')
                return events
            updates = json.dumps({'updates':[{'path':'heroIntro','value':'Short bio'}]})
            for name, args, owner in [('update_site_copy',updates,False),('update_site_copy','{',True),('unavailable', '{}',True)]:
                with patch.object(server, 'execute_agent_tool') as dispatch:
                    events = ask(name, args, owner)
                    dispatch.assert_not_called()
                    self.assertIn('error',next(e['result'] for e in events if e['type']=='tool_result'))
            events = ask('update_site_copy', updates)
            approval = next(e for e in events if e['type']=='approval_required')
            self.assertIn('Short bio',approval['diff'])
            server._pending_approvals.pop(approval['approvalId'])
            build.assert_not_called()

    def test_draft_does_not_publish_on_cancel(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(server, 'run_site_build') as build:
            copy = Path(temp) / 'site-copy.json'
            copy.write_text('{"heroIntro":"Initial"}')
            with patch.object(server, 'SITE_COPY_FILE', copy):
                _, event, _ = server.execute_agent_tool('update_site_copy', {'updates':[{'path':'heroIntro','value':'New'}]}, Path(temp))
                handler = Mock(path='/api/edit/agent-approve')
                handler._read_json.return_value = {'approvalId':event['approvalId'],'approved':False}
                server.PortfolioHandler.do_POST(handler)
                self.assertTrue(handler._send_json.call_args.args[1]['cancelled'])
                handler._read_json.return_value['approved'] = True
                server.PortfolioHandler.do_POST(handler)
                self.assertEqual(handler._send_json.call_args.args[0],404)
                self.assertEqual(copy.read_text(),'{"heroIntro":"Initial"}')
                build.assert_not_called()

    def test_site_copy_rejects_incomplete_updates(self):
        with self.assertRaises(ValueError):
            server.preview_site_copy('{"heroIntro":"Existing"}', [{'path':'heroIntro','value':'New'}, {'path':'subtitle'}])

    def test_forwarded_headers_require_proxy_peer(self):
        handler = Mock(client_address=('192.0.2.70', 4000), headers={'X-Forwarded-Proto':'https','X-Forwarded-For':'192.0.2.74'})
        handler._trusted_proxy_peer = lambda: server.PortfolioHandler._trusted_proxy_peer(handler)
        self.assertEqual(server.PortfolioHandler._client_ip(handler), '192.0.2.70')
        self.assertFalse(server.PortfolioHandler._is_https(handler))
        handler.client_address = ('127.0.0.1', 4000)
        self.assertEqual(server.PortfolioHandler._client_ip(handler), '192.0.2.74')
        self.assertTrue(server.PortfolioHandler._is_https(handler))

    def test_invalid_model_arguments_never_reach_tools(self):
        tools = {item['function']['name']: item['function']['parameters'] for item in server.AGENT_TOOLS}
        for name, args in [
            ('patch_entry', {'path': 'a', 'replacement': 'b'}),
            ('patch_entry', {'path':'a', 'target':'b', 'replacement':'c', 'replaceAll':'false'}),
            ('update_site_copy', {'updates':[{'path':'heroIntro','value':'New'}, {'path':'aboutBio','value':3}]}),
            ('delete_slideshow_slide', {'index':True,'reason':'Remove it'}),
            ('list_entries', {'collection':'unknown'}),
            ('list_entries', {'collection':'notes', 'private':True}),
        ]:
            with self.subTest(name=name, args=args), self.assertRaises(ValueError):
                server.validate_tool_input(args, tools[name])

    def test_removal_is_revision_bound_and_does_not_publish(self):
        with tempfile.TemporaryDirectory() as root, patch.object(server, 'run_site_build') as build, \
             patch.object(server, 'git_auto_commit'), patch.object(server, 'SLIDESHOW_FILE', Path(root) / 'slides.json'):
            copy = server.SLIDESHOW_FILE
            copy.write_text('[{"src":"/images/a.jpg","caption":"Old"},{"src":"/images/b.jpg"}]')
            def propose():
                _, ev, _ = server.execute_agent_tool('delete_slideshow_slide', {'index':0,'reason':'Retire this slide'}, Path(root))
                return server._pending_approvals.pop(ev['approvalId'])
            stale = propose()
            copy.write_text(copy.read_text().replace('Old','Changed'))
            with self.assertRaises(ValueError):
                server.execute_approved_change(stale, Path(root))
            self.assertEqual(len(json.loads(copy.read_text())), 2)
            result = server.execute_approved_change(propose(), Path(root))
            self.assertTrue(result['saved'])
            self.assertFalse(result['rebuilt'])
            self.assertEqual(json.loads(copy.read_text()), [{'src':'/images/b.jpg'}])
            build.assert_not_called()

    def test_no_tool_dispatch_when_tools_disabled(self):
        import io
        handler = Mock(dist_dir=Path('/unused'),wfile=io.BytesIO())
        handler._session_valid.return_value = True
        handler.wfile = io.BytesIO()
        call = {'id':'1','type':'function','function':{'name':'update_site_copy','arguments':'{}'}}
        response = {'choices':[{'message':{'tool_calls':[call]}}]}
        with patch.object(server, 'load_llm_settings', return_value={'baseUrl':'http://test','maxAgentSteps':1,'enableTools':False}), \
             patch.object(server, 'detect_model',return_value='test'), \
             patch.object(server, 'format_memory_prompt_block', return_value=''), \
             patch.object(server, '_build_headers', return_value={}), \
             patch.object(server.urllib.request,'urlopen') as urlopen, \
             patch.object(server, 'execute_agent_tool') as dispatch:
            urlopen.return_value.__enter__.return_value.read.return_value=json.dumps(response).encode()
            server.run_agent_crud_sse(handler, '', [{'role':'user','content':'Shorten my bio'}], {})
            dispatch.assert_not_called()
            events=[json.loads(line[6:]) for line in handler.wfile.getvalue().decode().splitlines() if line.startswith('data: ')]
            self.assertEqual(events[-1]['status'],'incomplete')
            self.assertEqual(events[-1]['reason'],'step_limit')

    def test_professional_summary_and_education_remain_pinned(self):
        ctx = '# Profile\n## Summary (/resume/)\nWork mission\n## Education (/resume/)\nPhysics\n## Notes\n### Entry (/notes/demo/)\n' + 'edit ' * 5000
        result = server.retrieve_relevant_context(ctx, 'edit', max_chars=1600)
        self.assertIn('Work mission',result)
        self.assertIn('Physics',result)
        self.assertLessEqual(len(result),1600)

    def test_copy_preview_shows_only_selected_fields(self):
        old = '{"heroIntro":"Old introduction","aboutBio":"Unrelated biography"}'
        preview = server.preview_site_copy(old, [{'path':'heroIntro','value':'Short version'}])
        res, event, changed = server.propose_edit('update_site_copy','src/data/site-copy.json',old,preview)
        server._pending_approvals.pop(event['approvalId'])
        self.assertIn('homepage',event['summary'].lower())
        self.assertIn('Old introduction',event['diff'])
        self.assertIn('Short version',event['diff'])
        self.assertNotIn('Unrelated biography',event['diff'])
