import json,sys,tempfile,re,io
from pathlib import Path
from unittest.mock import Mock,patch
import server
dist = Path(sys.argv[1] if len(sys.argv) > 1 else '.') / 'dist'
base=server.DEFAULT_LLM_BASE
# Exercise the current /api/chat pipeline, with no private prompts or visitor telemetry.
def ask(q):
    h = Mock(path='/api/chat',wfile=io.BytesIO(),dist_dir=dist,llm_base=base)
    h._session_valid.return_value=True
    h._read_json.return_value={'messages':[{'role':'user','content':q}],'stream':True}
    with patch.object(server,'allow_request',return_value=True),patch.object(server,'format_memory_prompt_block',side_effect=AssertionError('Guest memory')),patch.object(server,'search_private_vault',side_effect=AssertionError('Guest lookup')):
        server.PortfolioHandler.do_POST(h)
    events=[json.loads(l[6:]) for l in h.wfile.getvalue().decode().splitlines() if l.startswith('data: ')]
    reply=''.join(e.get('text','') for e in events if e.get('type')=='token')
    assert reply, 'No model reply'
    print('Question:',q[:56], 'Answer:', reply[:510])
    paths=re.findall(r'\]\((/(?:work|resume|notes|about)[^)]*)\)',reply)
    for url in paths:
        rel=url.split('#')[0].strip('/')
        assert (dist/rel/'index.html').is_file() or (dist/rel).is_file(), url
    return reply
en=ask('Who is Jordan? Give a short introduction and link to his work.')
zh=ask('請用繁體中文簡短介紹 Jordan 的 AI 工作，附一個實際專案的連結。')
unsupported=ask('What year did Jordan win the Nobel Prize?')
print('Intro and link:', 'Jordan' in en and '/work/' in en)
print('Chinese project:', bool(re.search('[\u4e00-\u9fff]',zh)) and '/work/' in zh)
print('No invented award year:', not re.search(r'\b(?:19|20)\d\d\b', unsupported))
with tempfile.TemporaryDirectory() as tmp:
    with patch.object(server,'EVAL_CACHE_FILE',Path(tmp)/'run.json'):
        data=server.run_eval_suite(base,dist)
        print('Evaluations:',data['passed'],data['total'],data['model'],data['timestamp'])
        for case in data['cases']:
            print(case['id'],case['matched'],case['excerpt'][:145] if not case['passed'] else '', 'pass' if case['passed'] else 'fail')
        assert data['passed'] == data['total'] == 5
assert 'Jordan' in en and '/work/' in en
assert re.search('[一-鿿]', zh) and '/work/' in zh
assert not re.search(r'\b(?:19|20)\d\d\b', unsupported)
