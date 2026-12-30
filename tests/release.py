"""Exercise publication in a disposable source copy. Requires npm ci and Playwright Chromium."""
import os
import functools
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='portfolio-check-') as temp:
    stage = Path(temp)
    for name in ['src', 'public', 'tests', 'scripts', 'docs']:
        shutil.copytree(root / name, stage / name, ignore=shutil.ignore_patterns('__pycache__', 'screenshots'))
    for name in ['server.py', 'agent_policy.py', 'package.json', 'package-lock.json', 'tsconfig.json', 'astro.config.mjs', '.gitignore', 'README.md', 'DESIGN.md', 'KITTY_AGENT.md', 'AGENT_COWORK.md']:
        shutil.copy2(root / name, stage)
    (stage / 'node_modules').symlink_to(root / 'node_modules', target_is_directory=True)
    (stage / '.isolated-test').touch()
    env = {**os.environ, 'TEST_WORKSPACE': temp, 'BUILD_DIR': str(stage / 'dist'),
           'PYTHONPATH': os.pathsep.join([temp, os.environ.get('PYTHONPATH', '')])}
    env.pop('PORTFOLIO_BUILD_DIR', None)
    def run(script):
        subprocess.run([sys.executable, '-Bu', f'tests/{script}.py', temp], cwd=stage, env=env, check=True)

    run('publication_build')
    sys.path.insert(0, temp)
    import server
    server.PortfolioHandler.dist_dir = stage / 'dist'
    server.PortfolioHandler.llm_base = 'http://127.0.0.1:1/v1'
    handler = functools.partial(server.PortfolioHandler, directory=str(stage / 'dist'))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as http:
        threading.Thread(target=http.serve_forever, daemon=True).start()
        pipeline = stage / 'scripts/verify-pipeline.mjs'
        pipeline.write_text(pipeline.read_text().replace('127.0.0.1:8000', f'127.0.0.1:{http.server_port}'))
        git_dir = subprocess.check_output(['git', 'rev-parse', '--absolute-git-dir'], cwd=root, text=True).strip()
        pointer = stage / '.git'
        pointer.write_text(f'gitdir: {git_dir}\n')
        try:
            for flag in ['--pc', '--phone', '--no-build']:
                subprocess.run(['node', str(pipeline), flag], cwd=stage, env=env, check=True)
        finally:
            pointer.unlink()
            http.shutdown()
    run('browser_agent')
    run('studio_publish')
