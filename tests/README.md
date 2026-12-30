# Website regression checks

Use the Node version supported by Astro and run `npm ci`. Install Playwright for Python and its Chromium browser with `python3 -m pip install playwright` and `python3 -m playwright install chromium` in a virtual environment.

- `npm run test:agent` checks policy, privacy, publication rules and edit approvals without a model.
- `npm run test:release` builds in a temporary copy, checks draft markers, runs PC and phone tracks plus all gates, exercises the intercepted browser journeys, then publishes a synthetic edit on a temporary loopback server. The second build uses a simulated model and real editor endpoints. The temporary copy is removed at exit.
- `npm run test:browser` uses an existing build. Set `BUILD_DIR` to point to another build. Chromium emulates 320, 390 and 1280 pixel widths. Microphone controls are checked visually in the DOM. Device audio quality needs a physical microphone.
- `PYTHONPATH=. python3 -B tests/live_answers.py` uses the configured model with synthetic questions and an existing dist. Pass a workspace path to select its dist. Model answers can vary. Inspect the unsupported claim and linked evidence alongside keyword scores.

## Agent security regression coverage

The security suite uses disposable policy files and intercepted provider calls. It passes shell-like input as inert text. It checks that a fabricated shell tool cannot reach dispatch, public tool blocks survive direct calls, and disabling the optional guard keeps shell screening in force. It also checks opt-in strict screening, legacy settings, invalid settings, model context and pending owner approvals.

The release browser journey uses a disposable authenticated session for the real settings API. It checks anonymous denial, public discovery, direct public calls and restoration before editing the staged site. The separate intercepted UI journey checks the Governance node and saves both audience lists across phone and desktop layouts.
