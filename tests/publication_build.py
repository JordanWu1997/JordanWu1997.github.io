import os
from pathlib import Path

if not (Path.cwd() / '.isolated-test').is_file() or Path.cwd().resolve() != Path(os.environ['TEST_WORKSPACE']).resolve():
    raise RuntimeError('Run via npm run test:release in an isolated copy.')

from pathlib import Path
import re,secrets,server
assert Path.cwd().is_relative_to('/tmp')
marker='never-export-'+secrets.token_hex(6)
artifacts=[]
try:
    for collection in ('projects','notes'):
        source=Path('src/content') / collection
        example=next(n for n in source.glob('*.md') if 'draft: true' not in n.read_text())
        data = example.read_text().split('---',2)[1]
        data=re.sub('^draft:.*$', '', data, flags=re.M)
        data=re.sub('^title: .+$', 'title: "Canary '+marker+'"',data,flags=re.M)
        temp=source / (marker+'-'+collection+'.md')
        temp.write_text('---'+data+'draft: true\n---\n'+marker+'\n')
        artifacts.append(temp)
    ok,message=server.run_site_build()
    assert ok, message[-400:]
    hits=[p.name for p in Path('dist').rglob('*') if p.is_file() and (marker in str(p) or marker.encode() in p.read_bytes())]
    print('Synthetic draft matches in staged public build:',hits[:10])
    assert not hits
    import json
    d=json.loads(Path('src/data/site-copy.json').read_text())
    for name in ['resume.md','llms-full.txt']:
        text=(Path('dist')/name).read_text()
        assert d['resumeSummary'] in text and d['resumeEducation']['school'] in text and all(b in text for item in d['resumeExperience'] for b in item['bullets'])
        assert 'undefined' not in text[:2300]
    print('Structured profile parity passed')
finally:
    for temp in artifacts: temp.unlink()
