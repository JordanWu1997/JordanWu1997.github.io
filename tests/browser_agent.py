"""Run with Playwright and a built dist. All HTTP requests are intercepted."""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox'])
    for width,height in [(320, 568), (390, 844), (1280, 800)]:
        page = browser.new_page(viewport={'width':width,'height':height})
        page.set_default_timeout(4500)
        requests = []
        errors = []
        counts = {'chat': 0, 'approval_failures': 0}
        security_reads = []
        security = {
            'blockTools': False,
            'injectionGuard': True,
            'strictGuard': False,
            'blockedTools': ['delete_project'],
            'availableTools': ['update_site_copy', 'create_note', 'delete_project'],
            'viewerTools': ['search_portfolio', 'get_project', 'get_resume'],
            'blockedViewerTools': ['get_project'],
            'askTools': ['web_search', 'search_portfolio', 'get_project', 'get_resume', 'query_knowledge_graph'],
            'enabledAskTools': [],
            'webSearchReady': True,
            'ownerToolsEnabled': True,
        }
        page.on('pageerror',lambda e: errors.append(str(e)))
        def route(r):
            path = urlsplit(r.request.url).path
            if path == '/api/auth/status':
                return r.fulfill(json={'authenticated':True,'configured':True})
            if path == '/api/health':
                return r.fulfill(json={'llm_enabled':True,'llm_online':True})
            if path == '/api/edit/files':
                return r.fulfill(json={'collections':{}})
            if path == '/api/edit/agent-security':
                if r.request.method == 'POST':
                    requests.append((path, r.request.post_data_json))
                    security.update(r.request.post_data_json)
                else:
                    security_reads.append(path)
                return r.fulfill(json=security)
            if path == '/api/edit/agent-approve':
                requests.append((path, r.request.post_data_json))
                if r.request.post_data_json['approved'] and counts['approval_failures'] == 0:
                    counts['approval_failures'] += 1
                    return r.fulfill(status=503,json={'error':'Temporarily unavailable. Please retry.'})
                return r.fulfill(json={'ok':True,'saved':'src/data/site-copy.json'})
            if path == '/api/edit/build':
                requests.append((path, {}))
                return r.fulfill(json={'ok':True,'output':'Built'})
            if path in ('/api/chat','/api/edit/agent-cowork'):
                requests.append((path,r.request.post_data_json))
                if path.endswith('cowork') and page.url.endswith('/studio/'):
                    events = [
                        {'type':'approval_required','approvalId':'preview','tool':'update_site_copy','target':'src/data/site-copy.json','summary':'Shorten introduction','diff':'-Old bio\n+New bio'},
                        {'type':'token','text':'Please review the change.'},
                        {'type':'done'},
                    ]
                    return r.fulfill(content_type='text/event-stream',body=''.join('data: '+json.dumps(e)+'\n\n' for e in events))
                if path == '/api/chat':
                    counts['chat'] += 1
                    if counts['chat'] == 1:
                        return r.fulfill(status=429,json={'error':'Busy'})
                events = ([{'type':'navigate','url':'/work/','label':'Explore projects'}] if path == '/api/chat' else []) + [
                    {'type':'token','text':'Jordan works in applied AI. See /work/.'},
                    {'type':'done'},
                ]
                return r.fulfill(content_type='text/event-stream', body=''.join('data: '+json.dumps(e)+'\n\n' for e in events))
            file = Path(os.getenv('BUILD_DIR', 'dist')) / path.lstrip('/')
            if file.is_dir():
                file = file/'index.html'
            if file.is_file() and r.request.url.startswith('http://localhost/'):
                return r.fulfill(path=file)
            r.fulfill(status=404,body='{}')
        page.route('**/*',route)
        page.goto('http://localhost/')
        page.wait_for_timeout(600)
        ask = page.locator('#hero-ask-input')
        assert ask.bounding_box()['y'] + ask.bounding_box()['height'] <= height
        assert page.evaluate('document.body.scrollWidth') <= width
        assert page.locator('h1').inner_text().strip().startswith('Kuan-Hsien')
        assert page.locator('#hero-voice-btn').is_visible(), 'Visitor voice entry should stay beside the text ask field.'
        page.locator('#hero-voice-btn').click()
        page.locator('#fa-window').wait_for(state='visible', timeout=3000)
        assert page.locator('#fa-mic-btn').is_visible(), 'Visitor chat should retain a voice control after opening from the homepage.'
        page.locator('#fa-close').click()
        page.locator('[data-hero-prompt]').first.click(timeout=3000)
        page.wait_for_timeout(450)
        assert requests[-1][0]=='/api/chat',requests
        assert 'busy' in page.locator('#fa-messages-inner').inner_text().lower()
        assert page.locator('#fa-messages-inner a[href="/resume/"]').count() >= 1
        page.evaluate("""window.dispatchEvent(new CustomEvent('floating-agent:open',{detail:{mode:'cowork',prompt:'PRIVATE_CANARY'}}))""")
        page.wait_for_timeout(400)
        assert requests[-1][0]=='/api/edit/agent-cowork',requests
        page.locator('#fa-close').click()
        page.locator('[data-hero-prompt]').first.click()
        page.wait_for_timeout(400)
        assert requests[-1][0]=='/api/chat',requests
        assert 'PRIVATE_CANARY' not in json.dumps(requests[-1])
        assert 'PRIVATE_CANARY' not in page.locator('#fa-messages-inner').inner_text()
        assert 'Jordan works in applied AI.' in page.locator('#fa-messages-inner').inner_text()
        assert page.locator('#fa-messages-inner a[href="/work/"]').count() >= 1, (requests[-1], errors, page.locator('#fa-messages-inner').inner_html()[-1200:])
        assert 'PRIVATE_CANARY' not in page.evaluate('JSON.stringify(sessionStorage)')
        assert page.locator('#fa-cowork-toggle').is_visible(), page.url
        page.locator('#fa-cowork-toggle').click(timeout=3000)
        assert 'PRIVATE_CANARY' in page.locator('#fa-messages-inner').inner_text()
        page.evaluate("window.dispatchEvent(new Event('studio:logout'))")
        assert 'PRIVATE_CANARY' not in page.locator('#fa-messages-inner').inner_text()
        assert page.locator('#fa-cowork-toggle').is_hidden()
        page.goto('http://localhost/studio/')
        page.wait_for_timeout(500)
        assert page.locator('#studio-instruction').is_visible(), 'Studio should keep a concise text request path.'
        studio_voice = page.locator('#studio-instruction-mic')
        assert studio_voice.is_visible(), 'Studio request composer should expose voice dictation beside text.'
        voice_label = studio_voice.get_attribute('aria-label').lower()
        assert 'tap quick' in voice_label and 'hold' in voice_label, voice_label
        assert page.locator('#fa-mic-btn').count() == 1, 'Studio agent composer should expose its voice control.'
        page.locator('#studio-nav-llm').click()
        pipeline_security = page.locator('#pipe-node-security')
        pipeline_security.scroll_into_view_if_needed()
        pipeline_security.click()
        page.locator('#llm-security-block-tools').wait_for(state='visible', timeout=4000)
        assert page.locator('#llm-security-link').count() == 0, 'Redundant Agent Security tab link should be removed.'
        assert page.locator('#llm-security-panel').get_attribute('open') is not None, 'Agent Security details should expand when clicked.'
        assert security_reads, 'Opening System > LLM should load persisted security controls.'
        assert 'Owner tools available' in page.locator('#llm-security-owner-state').inner_text()
        ask_tool_choices = page.locator('#llm-security-ask-tools input[type=checkbox]')
        assert ask_tool_choices.count() == 5
        web_search = page.locator('#llm-security-ask-tools input[aria-label*="web_search for Viewer Ask"]')
        assert web_search.is_enabled(), 'Configured web search should be available to enable for Visitor Ask.'
        web_search.check()
        assert web_search.is_checked()
        page.locator('#llm-security-injection-guard').uncheck()
        page.locator('#llm-security-save').click()
        page.get_by_text('Security policy saved and applied.', exact=False).wait_for(timeout=3000)
        first_security_write = [body for path, body in requests if path == '/api/edit/agent-security'][-1]
        assert first_security_write['injectionGuard'] is False
        assert first_security_write['enabledAskTools'] == ['web_search']
        page.locator('#llm-security-injection-guard').check()
        page.locator('#llm-security-strict-guard').check()
        page.locator('#llm-security-block-tools').check()
        page.locator('#llm-security-tool-input').fill('create_note')
        page.locator('#llm-security-add-tool').click()
        assert 'create_note' in page.locator('#llm-security-tools-list').inner_text()
        page.locator('[data-security-remove="delete_project"]').click()
        assert 'delete_project' not in page.locator('#llm-security-tools-list').inner_text()
        viewer_tools = page.locator('#llm-security-viewer-tools-list')
        assert 'get_project' in viewer_tools.inner_text()
        assert 'create_note' not in viewer_tools.inner_text()
        page.locator('[data-security-viewer-remove="get_project"]').click()
        page.locator('#llm-security-viewer-tool-input').fill('search_portfolio')
        page.locator('#llm-security-add-viewer-tool').click()
        assert 'search_portfolio' in viewer_tools.inner_text()
        page.locator('#llm-security-save').click()
        page.get_by_text('Security policy saved and applied.', exact=False).wait_for(timeout=3000)
        security_write = [body for path, body in requests if path == '/api/edit/agent-security'][-1]
        assert security_write == {
            'blockTools': True,
            'injectionGuard': True,
            'strictGuard': True,
            'blockedTools': ['create_note'],
            'blockedViewerTools': ['search_portfolio'],
            'enabledAskTools': ['web_search'],
        }, security_write
        page.goto('http://localhost/studio/')
        page.locator('#studio-instruction').wait_for()
        page.locator('#studio-instruction').fill('Shorten my homepage intro', timeout=4000)
        page.locator('#studio-request button[type=submit]').click(timeout=3000)
        page.locator('.ap-approve').wait_for(timeout=3000)
        assert 'New bio' in page.locator('#fa-messages-inner').inner_text()
        assert requests[-1][0]=='/api/edit/agent-cowork'
        page.locator('.ap-cancel').last.click(timeout=3000)
        assert requests[-1] == ('/api/edit/agent-approve', {'approvalId':'preview','approved':False}),requests
        page.get_by_text('Cancelled. No changes saved.', exact=True).wait_for(timeout=3000)
        page.locator('#fa-close').click()
        page.locator('#studio-instruction').fill('Shorten my homepage intro')
        page.locator('#studio-request button[type=submit]').click()
        page.locator('.ap-approve').last.click(timeout=3000)
        page.get_by_text('Temporarily unavailable. Please retry.', exact=True).wait_for(timeout=3000)
        page.locator('.ap-approve').last.click(timeout=3000)
        page.get_by_text('Saved to source. The next site build will include this edit.', exact=True).wait_for(timeout=3000)
        assert requests[-1] == ('/api/edit/agent-approve', {'approvalId':'preview','approved':True}),requests
        assert 'Publishing includes all saved changes' in page.locator('#studio-agent-hint').inner_text()
        assert page.locator('#studio-review-publish').is_visible()
        page.get_by_text('Review publishing', exact=True).click(timeout=4000)
        page.locator('#studio-review-publish').click(timeout=4000)
        page.wait_for_timeout(400)
        assert requests[-1][0]=='/api/edit/build',requests
        assert 'Published' in page.locator('#studio-agent-hint').inner_text()
        assert page.locator('#studio-review-publish').is_hidden()
        page.get_by_role('link', name='View homepage ↗').click()
        assert page.url == 'http://localhost/'
        assert page.locator('h1').inner_text().strip().startswith('Kuan-Hsien')
        assert not errors,errors
        print(width, 'passed')
        page.close()
