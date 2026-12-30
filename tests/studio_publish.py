import os
from pathlib import Path

if not (Path.cwd() / '.isolated-test').is_file() or Path.cwd().resolve() != Path(os.environ['TEST_WORKSPACE']).resolve():
    raise RuntimeError('Run via npm run test:release in an isolated copy.')

from pathlib import Path
import sys,os,io,json,threading,secrets,functools,tempfile,shutil
from urllib.parse import urlsplit
from unittest.mock import patch
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
stage=Path(sys.argv[1])
assert stage.is_relative_to('/tmp') and (stage/'dist/index.html').is_file()
sys.path.insert(0,str(stage))
import server
assert server.ROOT == stage
server.detect_model=lambda *args,**kw:'editor-simulation'
server.load_llm_settings=lambda *args,**kw: {'baseUrl':'http://model-fixture/v1','enableTools':True,'llmEnabled':True,'timeoutSec':80}
server._build_headers=lambda *args,**kw:{'Content-Type':'application/json'}
server.format_memory_prompt_block=lambda *args:''
marker='Studio release verifier confirmed.'
target=server.SITE_COPY_FILE
old=target.read_bytes()
old_copy=json.loads(old)['heroIntro']
def chat(req, **kw):
    assert req.full_url == 'http://model-fixture/v1/chat/completions'
    opts=json.loads(req.data)
    assert any(t['function']['name']=='update_site_copy' for t in opts['tools'])
    call={'id':'test','type':'function','function':{'name':'update_site_copy','arguments':json.dumps({'updates':[{'path':'heroIntro','value':marker}]})}}
    return io.BytesIO(json.dumps({'choices':[{'message':{'role':'assistant','tool_calls':[call]}}]}).encode())
server.urllib.request.urlopen=chat
key=secrets.token_hex(16)
class StageHandler(server.PortfolioHandler):
    dist_dir=stage/'dist'
    llm_base='http://model-fixture/v1'
    def _auth_identity(self):
        if self._get_cookie('stage')==key:return True,'totp',''
        return False,'',''
    def log_message(self,*args): pass
http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(StageHandler,directory=str(stage/'dist')))
addr=f'http://127.0.0.1:{http.server_port}'
threading.Thread(target=http.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--no-sandbox'])
        ctx=browser.new_context(viewport={'width':1280,'height':800},service_workers='block')
        ctx.route('**/*', lambda r:r.continue_() if r.request.url.startswith(addr+'/') else r.abort())
        assert ctx.request.post(addr+'/api/edit/agent-approve',data={'approvalId':'invalid','approved':True}).status==401
        policy_url = addr + '/api/edit/agent-security'
        assert ctx.request.get(policy_url).status == 401
        assert ctx.request.post(policy_url, data=server.SECURITY_DEFAULTS).status == 401
        ctx.add_cookies([dict(name='stage',value=key,url=addr)])
        policy = ctx.request.get(policy_url).json()
        assert 'update_site_copy' in policy['availableTools']
        policy = {key:policy[key] for key in ('blockTools','blockedTools','injectionGuard')}
        assert ctx.request.post(policy_url, data={**policy, 'blockedTools':['update_site_copy']}).ok
        assert ctx.request.get(policy_url).json()['blockedTools'] == ['update_site_copy']
        locked = {**policy, 'strictGuard': True, 'blockedViewerTools':['get_resume'], 'enabledAskTools':['web_search','get_resume']}
        assert ctx.request.post(policy_url, data=locked).ok
        assert set(ctx.request.get(policy_url).json()['enabledAskTools']) == {'web_search','get_resume'}
        assert 'get_resume' not in ctx.request.get(addr + '/api/mcp').json()['tools']
        assert 'get_resume' not in [t['name'] for t in ctx.request.get(addr+'/api/agent/tools.json').json()['tools']]
        rpc = {'jsonrpc':'2.0','id':1,'method':'tools/call','params':{'name':'get_resume','arguments':{}}}
        assert 'error' in ctx.request.post(addr+'/api/mcp',data=rpc).json()
        assert ctx.request.post(policy_url, data=policy).ok
        assert 'get_resume' in ctx.request.get(addr+'/api/mcp').json()['tools']
        page=ctx.new_page()
        page.set_default_timeout(6000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(addr+'/studio/',wait_until='domcontentloaded')
        page.locator('#studio-instruction').fill('Change my homepage introduction for this isolated check.')
        page.locator('#studio-request button[type=submit]').click()
        page.locator('.ap-approve').wait_for()
        assert marker in page.locator('#fa-messages-inner').inner_text()
        print('Preview shown in Chromium. Public/source unchanged:', target.read_bytes()==old and marker not in (stage/'dist/index.html').read_text())
        assert target.read_bytes()==old
        page.locator('.ap-approve').click()
        page.get_by_text('Review publishing',exact=True).wait_for()
        assert json.loads(target.read_text())['heroIntro']==marker
        for name in ('index.html','llms-full.txt','llms.txt'):
            assert marker not in (stage/'dist'/name).read_text()
        print('Saved to isolated source only')
        page.get_by_text('Review publishing',exact=True).click()
        with page.expect_response('**/api/edit/build',timeout=130000) as built:
            page.locator('#studio-review-publish').click()
        data=built.value.json()
        assert data['ok'],data.get('output','')[-250:]
        for name in ('index.html','llms-full.txt','llms.txt'):
            assert marker in (stage/'dist'/name).read_text(),name
        page.get_by_role('link',name='View homepage').click(timeout=5000)
        assert marker in page.locator('main').inner_text()
        assert not errors,errors
        print('Staged publish verified in browser and both agent exports; no JavaScript errors')
        browser.close()
finally:
    http.shutdown()
    http.server_close()
    target.write_bytes(old)
