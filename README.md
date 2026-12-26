# Purrfolio

### Kuan-Hsien Wu’s Agent-Native Personal Observatory, Portfolio & Second Brain

> **Purrfolio** (*Purr* + *Portfolio*) is an offline-first, AI-native personal website combining an editorial portfolio, Obsidian-linked bilingual knowledge base, Jupyter/Notion Co-Work Studio, live Hybrid RAG + MCP server, and **Noir** — a 2.5D physics-governed autonomous observatory cat — served from a single-port Python sidecar behind Cloudflare Tunnel + Cloudflare Access with a private Tailscale LLM backend.

[![Live Observatory](https://img.shields.io/badge/Live_Observatory-www.jordankhwu.dev-10B981?logo=cloudflare&logoColor=white)](https://www.jordankhwu.dev)
[![Static Showcase](https://img.shields.io/badge/GitHub_Pages-jordanwu1997.github.io-24292F?logo=github&logoColor=white)](https://jordanwu1997.github.io)
[![Astro 5](https://img.shields.io/badge/Astro-5.x-BC52EE?logo=astro&logoColor=white)](https://astro.build)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Python 3 Sidecar](https://img.shields.io/badge/Python_3-Sidecar-3776AB?logo=python&logoColor=white)](./server.py)
[![MCP JSON-RPC 2.0](https://img.shields.io/badge/MCP-JSON--RPC_2.0-10B981)](#agent--machine-readable-endpoints)
[![Dual-Track SOP](https://img.shields.io/badge/Verified-PC_%2B_Phone_%2B_Visual_E2E-D97757)](#verification-pipeline-pc--phone-sop)

---

## Visual Tour & Live Demos

### Desktop (`1280×800`) & Mobile (`390×844`) Experience

<table>
  <tr>
    <td width="73%" valign="top">
      <img src="./docs/assets/demo-home-pc.png" alt="Desktop Home — Atelier Paper theme, Cover Slideshow, Voice Ask bar & 2.5D Noir Kitty" />
      <p align="center"><em>Desktop Home — Cover Slideshow, Voice Ask bar, Noir AI (⌘K) &amp; 2.5D Kitty Playground</em></p>
    </td>
    <td width="27%" valign="top">
      <img src="./docs/assets/demo-home-phone.png" alt="Phone Home (390x844) — Responsive Mobile UI, PWA Shortcuts & Noir Companion" />
      <p align="center"><em>Mobile (390×844) — PWA &amp; Thumb-First RWD</em></p>
    </td>
  </tr>
</table>

### Feature Showcase

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/assets/demo-resume-tailored.png" alt="Tailored Recruiter Brief — /resume/?for=AI+Engineering+Team&lens=llm" />
      <p align="center"><strong>Tailored Recruiter Briefs &amp; JD Matcher</strong><br/><code>/resume/?for=AI+Engineering+Team&amp;lens=llm</code> + 1-click PDF print</p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/assets/demo-rag-playground.png" alt="Flagship Case Study — Local LLMs, RAG & Agentic AI Expert System with schematics & Live RAG Playground" />
      <p align="center"><strong>Case Studies &amp; Live RAG Playground</strong><br/>Theme-adaptive schematics + live Hybrid RRF chunk inspector</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/assets/demo-notes.png" alt="Notes & Memory Lane — Bilingual Notes, Culture Shelf & 34 Archived Notion Pages" />
      <p align="center"><strong>Second Brain, Culture Shelves &amp; Memory Lane</strong><br/>EN/繁中 notes, 2020–2022 Notion archive (preserved timestamps), TOC &amp; KaTeX</p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/assets/demo-engineering.png" alt="System Engineering Hub — Architecture Blueprint, ADRs, Dual-Track SOP & Build Logs" />
      <p align="center"><strong>Live System Engineering Hub (<code>/engineering/</code>)</strong><br/>SVG topology, 5 ADRs, Dual-Track PC+Phone SOP &amp; signed AI build logs</p>
    </td>
  </tr>
</table>

### Try the Live Agent & RAG APIs (CLI Demo)

Once `server.py` is running locally (or via your Tailscale Funnel URL), any AI agent or developer can query the portfolio directly:

```bash
# 1. Inspect live Hybrid Semantic + Okapi BM25 RRF chunk scores & latency
curl -s -X POST http://127.0.0.1:8000/api/rag/inspect \
  -H "Content-Type: application/json" \
  -d '{"query":"local LLM RAG Tailscale architecture","limit":3}' | jq '{latencyMs, queryTokens, results: [.results[] | {title, score, route}]}'

# 2. Discover read-only MCP (JSON-RPC 2.0) tools
curl -s -X POST http://127.0.0.1:8000/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | jq '.result.tools[].name'

# 3. Query the 124-node Knowledge Graph via MCP
curl -s -X POST http://127.0.0.1:8000/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"query_knowledge_graph","arguments":{"keyword":"rag"}}}' | jq '.result.structuredContent'
```

---

## Why This Exists

Most personal websites are static brochures that quickly go stale. This project explores a different model for the agentic AI era:

1. **For Hiring Managers & Engineers:** Live proof-of-work instead of static buzzwords — test the real **Hybrid Semantic + BM25 RRF RAG retriever** directly on `/work/local-llm-rag-agentic/`, tailor `/resume/` to any Job Description with 1-click PDF export, inspect live **MCP (`/api/mcp`)** tools & **5-case RAG Evals**, and audit the full **System Engineering & Dual-Track SOP** on `/engineering/`.
2. **For Daily Personal Use (PC + Phone):** A zero-friction, voice-first **Second Brain & Co-Work Studio** (`/studio/`) where you can capture offline Quick Sparks on your phone, speak or type rough thoughts and let **Noir** organize/crystallize them with human-in-the-loop review, edit Markdown cells Notion/Jupyter-style with Git snapshots, manage cat albums & practice-ready music sheets, and browse an interactive **Knowledge Graph** (`/graph/`).

---

## System Architecture (3-Tier Production Topology)

```mermaid
flowchart TD
  subgraph Client["Client Layer · Dual-Track RWD (PC 1280x800 & Phone 390x844 · Offline-First PWA)"]
    A["Astro 5 SSG + Tailwind v4\nAtelier Paper / Observatory Night\nPagefind Offline Search"]
    B["Noir AI Hub (⌘K)\nChat · Search · Voice · Page Picker\n2.5D Physics Kitty Playground"]
    C["Co-Work Studio CMS (/studio/)\nNotion Cells · YAML Form · Git History\n🤖 LLM Control · 📬 Inbox · 📊 Insights"]
    D["Interactive Views\nKnowledge Graph · Live RAG Demo\nTailored Resume · Sheet Practice Mode"]
  end

  subgraph Edge["Cloudflare Edge · www.jordankhwu.dev"]
    CF["Cloudflare Tunnel (cloudflared QUIC)\n+ Cloudflare Access (Public DNS)\n/studio & /api/edit -> Edge 302"]
  end

  subgraph Sidecar["Tier 1 · Self-Hosted Python 3 Sidecar · server.py (127.0.0.1:8000 · khw-web.service)"]
    E["Static dist/ + Dynamic OG SVGs\nService Worker (/sw.js) + PWA Manifest"]
    F["Public AI & Discovery APIs\n/api/chat · /api/text-assist · /api/rag/inspect\n/api/mcp (JSON-RPC 2.0) · /api/agent/evals"]
    G["Dual-Auth Gate (CF Access RS256 JWT + TOTP)\n/api/edit/* CRUD · Approval-Gated Delete\nLLM Settings & Live Rate-Limit Tuner"]
    H["Git-Native & Local State\nMarkdown Content · sparks.json · noir-memory.json\nZero-Cookie Telemetry · Private Contact Inbox"]
  end

  subgraph Model["Private OpenAI-Compatible /v1 Runtime (Tailscale Mesh)"]
    I["OpenAI-Compatible LLM Endpoint\n/v1/models · /v1/chat/completions (SSE + Tools + VLM)\nOptional /v1/embeddings & /v1/audio/transcriptions"]
  end

  subgraph Ops["Tier 2 & Tier 3 · Public Fallback & Offsite Backup"]
    GH["Tier 2 · Public GitHub Showcase\nPurrfolio + JordanWu1997.github.io\n(Work + Resume + System ONLY · 0 Private Data)"]
    GD["Tier 3 · Daily rclone Google Drive\n03:30 Timer -> mirror/ + 30d snapshots/\n+ Optional gdrive-crypt Private Vault"]
  end

  Client <-->|"HTTPS (Full SSL)"| Edge
  Edge <-->|"Encrypted Tunnel -> 127.0.0.1:8000"| Sidecar
  Sidecar <-->|"Private Tailscale Mesh"| Model
  Sidecar -.->|"sync-public-github.sh"| GH
  Sidecar -.->|"backup-gdrive.sh (03:30)"| GD
```

---

## Core Capabilities

### 1. Portfolio, Recruiter Conversion & Proof-of-Work
- **Live Interactive RAG Playground (`/work/local-llm-rag-agentic/`):** Query the actual production **Okapi BM25 + Semantic TF-IDF Cosine + Bilingual Concept Expansion (RRF)** engine live via `POST /api/rag/inspect` and inspect chunk scores, matched tokens, expanded concepts, and millisecond latency.
- **Interactive Role-Tailored `/resume/`:** Preset lenses (`LLM & Agentic AI`, `Computer Vision & Edge`, `Physics & Research`), paste-any-JD instant highlighter, shareable tailored links (`/resume/?for=Company&lens=llm&jd=...`) generated in Studio, and 1-click **Print Tailored PDF** + machine-readable `/resume.md`.
- **Direct `/contact/` Inquiry Form + Studio Inbox:** Honeypot + rate-limited message form saving privately to `.contact_messages.json` (`0600`) with unread badges in Studio.
- **Privacy-First Local Telemetry:** Zero cookies, zero third-party trackers, zero raw IPs — anonymized page views, resume PDF prints, and visitor questions visible only to the owner in Studio's **📊 Visitor Insights**.
- **Dynamic Per-Page Social Cards & Live GitHub Badges:** Build-time `1200×630` SVG OpenGraph preview cards (`/og/work/<slug>.svg`, `/og/notes/<slug>.svg`) + 6-hour cached live GitHub star/update badges on `/work/`.

### 2. Noir AI Hub & Human-in-the-Loop Co-Work
- **Unified `⌘K` Assistant (PC & Phone):** 4 desktop layouts (`Float`, `Overlay`, `True Tiling Sidebar`, `Fullscreen`), zero-gap Android/iOS virtual keyboard docking (`interactive-widget=resizes-content`), and graceful offline fallback to **Pagefind** search if the LLM is asleep.
- **Voice-First Everywhere:** Short-tap quick dictation + long-press continuous recording (`REC ∞`), bilingual **EN / 繁體中文** toggle, local Whisper `/api/voice/transcribe` fallback, Web Speech **🔊 Listen** playback, and 1-tap **✓ Fix Typos** / **✨ Summarize** draft cleanup.
- **Human-in-the-Loop Thought Crystallizer:** Speak or jot rough thoughts → Noir organizes, rephrases, inserts real `[[wikilinks]]`, extracts smart Movie/Book fields (`creator`, `year`, `rating`, `status`), lets you refine/undo iteratively, and only saves/publishes after explicit approval.
- **Approval-Gated Agent CRUD:** Noir can read, search, patch (`patch_entry`), and author content with automatic Git snapshot commits and inline unified diffs — **every destructive deletion is strictly paused by `server.py` until explicit owner confirmation**.
- **Agent LLM Control Center (`/studio/?view=llm`):** Switch any OpenAI-compatible `/v1` entrypoint, run a live **7-capability probe** (Chat, Streaming, 1×1 PNG Vision, Tools, Reasoning, Embeddings, Whisper), toggle **Reasoning ON/OFF** + effort (`Low`/`Medium`/`High`), tune temperature/top-p/tokens/timeout/steps, and monitor/tune live **per-IP & global GPU rate limits**.
- **Persistent Noir Memory (`noir-memory.json`):** Transparent, owner-editable preferences injected into Co-Work, AI Assist, and Crystallizer prompts.

### 3. Second Brain, Studio CMS & Daily Collections
- **Icon-First Co-Work Studio (`/studio/`):** Flat workspace tabs (`Notes`, `Sparks`, `Work`, `Cats`, `Sheets`, `Media`, `Hero`, `🤖 LLM`), Notion preview-to-edit flow, 2-mode ordered YAML questionnaire ↔ raw YAML, Jupyter-style collapsible Markdown cells with `/` slash AI & Phone thumb-sheet, live LCS diffs, Git history/restore, and unified Unsaved Diff + Undo.
- **NotebookLM-Style Multi-Note Synthesis & Site Gardener:** Select 2–6 notes (`☑ Synthesize`) or trigger **🗓 Weekly Journal Digest** to synthesize Sparks + notes into a new cited entry; run **🌿 AI Site Gardener** to catch broken `[[wikilinks]]`, orphans, stale sparks, and unused media.
- **Offline-First Phone PWA (`manifest.webmanifest` + `sw.js`):** Installable on Android/iOS with home-screen shortcuts (`Voice Ask`, `Quick Spark`, `Studio`) and an auto-syncing offline Spark queue (`src/lib/offlineSparks.ts`).
- **Long-Note Archive & Knowledge Graph (`/notes/`, `/graph/`):** 54+ bilingual notes (including 34 archived Notion pages with original 2020–2022 `created_time` timestamps preserved), Visual Culture Shelves (`List` / `Shelf`), Memory Lane, Reading Time, collapsible TOC, progressive KaTeX math rendering, Related Notes, and an interactive 124-node force-directed graph.
- **Smart Importer & Zero-Lock-In Backup:** CLI (`scripts/import-kb.mjs`) + browser `📥 Import .md` dropzone preserving creation dates & `[[wikilinks]]`, plus 1-click **📦 Export Full Backup (`.zip`)** in Studio.
- **Cat Albums & Sheet Music Practice Mode:** Drag-and-drop multi-photo cat upload with zero-dependency JPEG EXIF date parsing; music sheet viewer with 2-page spread, warm/night filters, **touch-swipe page turns**, **hands-free auto-scroll**, **Web Audio BPM metronome**, and per-song saved tempo.

### 4. 2.5D Autonomous Kitty Playground (`KITTY_AGENT.md`)
- Modular 60Hz fixed-timestep physics (`PhysicsEngine.ts` — downward gravity, momentum, friction, ballistic jump reachability solver, solid DOM card collisions), limited-FOV perception, circadian time-of-day needs (`dawn`/`day`/`dusk`/`night`), persistent personality & favorite resting spots, 25+ feline behaviors, draggable physics yarn ball & laser toys, and a pinned resizable observation stage inside Noir's hub.

---

## Complete Rebuild & 3-Tier Production Deployment Guide

Follow this end-to-end runbook to rebuild the entire **Purrfolio** stack from scratch on a fresh Ubuntu machine (tested on Ubuntu 22.04 `aarch64` & `x86_64`). Full reference is also kept in [`docs/DEPLOYMENT_AND_BACKUP_GUIDE.md`](./docs/DEPLOYMENT_AND_BACKUP_GUIDE.md).

### Step 1 — Host Prerequisites, Restore & Build

```bash
# 1. System packages (python3-cryptography enables Cloudflare Access RS256 JWT verification)
sudo apt-get update && sudo apt-get install -y git curl rsync python3 python3-cryptography

# 2. Restore full personal vault from Google Drive backup (Tier 3) OR clone clean public repo:
# Option A (Full Restore with Notes, Cats, Sheets & Media):
#   ~/.local/bin/rclone sync gdrive:Purrfolio/mirror ~/Desktop/Web
#   # Optional encrypted dotfiles (.env, .studio_auth.json, material/):
#   ~/.local/bin/rclone copy gdrive-crypt:Purrfolio-Private ~/Desktop/Web
# Option B (Fresh Public Codebase Clone):
git clone git@github.com:JordanWu1997/Purrfolio.git ~/Desktop/Web
cd ~/Desktop/Web

# 3. Ensure Node.js 20+ is on PATH (e.g. ~/.local/node/bin)
export PATH="$HOME/.local/node/bin:$PATH"
npm ci

# 4. Initialize local TOTP + Passphrase fallback auth (for localhost / Tailscale)
python3 server.py --init-auth

# 5. Create private .env (chmod 600 .env — never committed to git)
cat <<'EOF' > .env
SITE_URL=https://www.jordankhwu.dev
LLM_BASE_URL=http://<YOUR_TAILSCALE_LLM_IP>:18080/v1
STUDIO_PASSPHRASE=<your-strong-passphrase>

# Cloudflare Access Dual-Auth (fail-closed until all 3 are set)
CF_ACCESS_TEAM_DOMAIN=<your-team>.cloudflareaccess.com
CF_ACCESS_AUD=<64-char-application-audience-tag>
CF_ACCESS_ALLOWED_EMAIL=jordankhwu@gmail.com
EOF
chmod 600 .env

# 6. Build static Astro site + Pagefind offline search index & install 24/7 systemd --user daemon
npm run build
bash scripts/install-service.sh
systemctl --user status khw-web.service
curl -sS http://127.0.0.1:8000/api/auth/status
```

### Step 2 — Tier 1: Cloudflare Tunnel + Cloudflare Access Dual-Auth

Expose `127.0.0.1:8000` at **`https://www.jordankhwu.dev`** with zero open router ports and edge-enforced owner auth:

1. **Install `cloudflared`:**
   ```bash
   curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
   echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' | sudo tee /etc/apt/sources.list.d/cloudflared.list
   sudo apt-get update && sudo apt-get install -y cloudflared
   ```
2. **Create Tunnel in Cloudflare One (`https://one.dash.cloudflare.com/`) → Networks → Connectors → Cloudflare Tunnels:**
   - Install the tunnel service with the token Cloudflare provides:
     ```bash
     sudo cloudflared service install <YOUR_TUNNEL_TOKEN>
     sudo systemctl status cloudflared.service
     ```
   - In the tunnel's **Published application routes** tab, map **Subdomain:** `www`, **Domain:** `jordankhwu.dev` → **Service Type:** `HTTP`, **URL:** `127.0.0.1:8000`.
   - Under **Cloudflare Dashboard → SSL/TLS → Overview**, ensure mode is **Full**.
3. **Enable Cloudflare Access (Edge Auth + Zero Double-Login alongside TOTP):**
   - Go to **Cloudflare One → Access controls → Applications → Add an application → Self-hosted → Public DNS**.
   - Add **2 paths** on your exact subdomain (leave `/` and `/api/chat` public!):
     - `www.jordankhwu.dev` · Path: `studio`
     - `www.jordankhwu.dev` · Path: `api/edit`
   - Add policy: **Action:** `Allow` · **Include → Emails:** `jordankhwu@gmail.com`.
   - Leave **Accept all available identity providers** enabled (gives built-in Email 6-digit OTP; optionally add Google/GitHub later).
   - Copy **Team Domain** (`<team>.cloudflareaccess.com`) and **Application Audience (AUD) Tag** into `.env` (Step 1). `server.py` reads `.env` dynamically and verifies Cloudflare's RS256 JWT (`CF_Authorization` cookie & `Cf-Access-Jwt-Assertion` header) against `/cdn-cgi/access/certs` — unlocking Studio, Inline Editor, QuickSpark & Noir `AI Edit` across every page with zero double-login, while local TOTP remains active on `localhost` / Tailscale.
4. **Verify live edge protection:**
   ```bash
   curl -sSI -A "Mozilla/5.0" https://www.jordankhwu.dev/ | head -n 1         # HTTP/2 200 (public)
   curl -sSI -A "Mozilla/5.0" https://www.jordankhwu.dev/studio/ | head -n 1  # HTTP/2 302 -> Cloudflare Access
   ```

### Step 3 — Tier 2: Leak-Proof Public GitHub Showcase & 24/7 `github.io` Fallback

1. **Generate & register a dedicated SSH key** at `https://github.com/settings/keys`:
   ```bash
   ssh-keygen -t ed25519 -C "jordankhwu@gmail.com" -f ~/.ssh/id_ed25519_github -N ""
   cat <<'EOF' >> ~/.ssh/config
   Host github.com
     HostName github.com
     User git
     IdentityFile ~/.ssh/id_ed25519_github
     IdentitiesOnly yes
   EOF
   chmod 600 ~/.ssh/config && ssh -T git@github.com
   ```
2. **Sync clean public snapshots** (strips all personal notes, cat albums, music sheets, uploads, `sparks.json`, `noir-memory.json`, and secrets, with hard safety aborts):
   ```bash
   bash scripts/sync-public-github.sh --dry-run    # Verify 0 personal files & 0 secrets
   bash scripts/sync-public-github.sh --push-all   # Push to Purrfolio + JordanWu1997.github.io
   ```
3. On `JordanWu1997/JordanWu1997.github.io` → **Settings → Pages → Source: GitHub Actions**. [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) builds with `PUBLIC_SHOWCASE_ONLY=1` and links straight to `https://www.jordankhwu.dev`, while running clean CI build verification on `Purrfolio`.

### Step 4 — Tier 3: Automated Daily Google Drive Backup (`rclone`)

1. **Install official `rclone` into `~/.local/bin/rclone` (zero `sudo`, ARM64 or `amd64`):**
   ```bash
   ARCH="arm64"  # use "amd64" on x86_64
   mkdir -p ~/.local/bin /tmp/rclone-dl
   curl -fsSL "https://downloads.rclone.org/rclone-current-linux-${ARCH}.zip" -o /tmp/rclone-dl/rclone.zip
   python3 -c "
   import zipfile, pathlib, shutil, os
   with zipfile.ZipFile('/tmp/rclone-dl/rclone.zip') as zf:
       t = [n for n in zf.namelist() if n.endswith('/rclone')][0]
       with zf.open(t) as s, open(pathlib.Path.home()/'.local/bin/rclone', 'wb') as d:
           shutil.copyfileobj(s, d)
   os.chmod(pathlib.Path.home()/'.local/bin/rclone', 0o755)
   " && rm -rf /tmp/rclone-dl && ~/.local/bin/rclone version
   ```
2. **Connect Google Drive (`gdrive:`) & optional encrypted vault (`gdrive-crypt:`):**
   ```bash
   ~/.local/bin/rclone config
   # Create remote 'gdrive' (type: drive, scope: 3 / drive.file)
   # Tip: Use your own free Google Cloud Desktop OAuth client_id & click "Publish App"
   #      so daily backups never expire after 7 days or hit shared client_id limits.
   # Optional: Create remote 'gdrive-crypt' (type: crypt -> gdrive:Purrfolio/private-encrypted)
   ```
3. **Run initial backup & enable the 03:30 AM daily `systemd --user` timer:**
   ```bash
   bash scripts/backup-gdrive.sh --dry-run
   bash scripts/backup-gdrive.sh
   mkdir -p ~/.config/systemd/user
   cp scripts/purrfolio-backup.service scripts/purrfolio-backup.timer ~/.config/systemd/user/
   systemctl --user daemon-reload
   systemctl --user enable --now purrfolio-backup.timer
   systemctl --user list-timers purrfolio-backup.timer
   ```

### Importing Existing Markdown / Obsidian / Notion Notes

```bash
# Preview without writing (preserves original created dates & [[wikilinks]])
node scripts/import-kb.mjs /path/to/notes --type=engineering --tag=obsidian --dry-run

# Write into src/content/notes/ and copy relative images into public/images/uploads/
node scripts/import-kb.mjs /path/to/notes --type=engineering --tag=obsidian
```

---

## Configuration & Security Model

Runtime secrets and private data live strictly in `0600` gitignored dotfiles (never bundled into `dist/`, public GitHub exports, or Studio backup ZIPs):

| File / Env Var | Purpose |
| --- | --- |
| `.env` (`SITE_URL`, `LLM_BASE_URL`, `LLM_API_KEY`, `STUDIO_PASSPHRASE`, `WHISPER_API_BASE`) | Base site & Tailscale LLM defaults |
| `.env` (`CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`, `CF_ACCESS_ALLOWED_EMAIL`) | Fail-closed Cloudflare Access RS256 JWKS Dual-Auth |
| `.studio_auth.json` | Salted passphrase hash, TOTP secret, session & trusted-device keys (local fallback) |
| `.llm_settings.json` | Live OpenAI-compatible `/v1` entrypoint, reasoning, sampling & rate-limit settings |
| `.contact_messages.json` | Private `/contact/` inquiry inbox (owner-only via Studio) |
| `.site_telemetry.json` | Zero-cookie, zero-PII local page/feature counters (owner-only via Studio) |

- Every `/api/edit/*` route enforces same-origin checks + **Dual-Auth** (verified Cloudflare Access RS256 JWT OR signed `HttpOnly; SameSite=Strict` TOTP session cookie, returning `401` when unauthenticated; additionally blocked at Cloudflare's edge with `302`).
- Public AI routes (`/api/chat`, `/api/text-assist`, `/api/rag/inspect`, `/api/mcp`, `/api/voice/transcribe`, `/api/contact`) are protected by a live-tunable sliding-window per-IP (`CF-Connecting-IP` aware) + global rate limiter.

---

## Key Routes & Agent Endpoints

### Human Pages
- `/` — Editorial Home, Cover Slideshow, Featured Case Studies, Voice Ask & *Currently* strip
- `/work/` — Filterable Case Studies with live GitHub stats + `/work/local-llm-rag-agentic/` Live RAG Playground
- `/resume/` — Interactive Recruiter Lens, Paste-a-JD Matcher, `?for=Company` Briefs & Printable PDF
- `/notes/` — Bilingual Notes & 2020–2026 Notion Archive, Culture Shelves, Memory Lane, TOC & KaTeX Math
- `/collections/cats/` & `/collections/sheets/` — Swipeable Cat Albums & Music Sheet Practice Viewer
- `/graph/` — Interactive 124-node Knowledge Graph with kitty yarn-ball physics
- `/engineering/` — Transparent Architecture Blueprint, Agentic Loop, ADRs, Dual-Track SOP, Build Logs & Roadmap
- `/studio/` — TOTP-Protected Co-Work Studio CMS, Sparks Inbox & `/studio/?view=llm` Control Center
- `/contact/` — Direct inquiry form, copy email, LinkedIn, GitHub & feeds

### Agent & Machine-Readable Endpoints
- `POST /api/mcp` — Live read-only **Model Context Protocol (JSON-RPC 2.0)** server (`initialize`, `tools/list`, `tools/call`)
- `POST /api/rag/inspect` — Live Hybrid RRF retrieval inspector
- `GET /api/agent/evals` & `POST /api/agent/evals/run` — 5-case grounded RAG evaluation benchmark
- `/api/agent/manifest.json` & `/api/agent/tools.json` — Agent discovery manifest & tool schemas
- `/llms.txt`, `/llms-full.txt`, `/resume.md`, `/api/graph.json`, `/rss.xml`, `/og/<work|notes>/<slug>.svg`

---

## Verification Pipeline (PC + Phone SOP)

Every change is verified across **6 automated Core gates + PC (`1280×800`) + Phone (`390×844` Android & iOS) + Headless Visual E2E**:

```bash
npm run verify       # All 6 gates (Schema/Privacy, Astro+Pagefind, DESIGN.md/CSS Layers, PC VM, Phone VM, Live API/401/MCP)
npm run test:pc      # Track A: Desktop 1280x800 runtime, layouts & Studio checks
npm run test:phone   # Track B: Mobile 390x844 Android + iOS keyboard, voice & RWD checks
npm run test:visual  # Headless Firefox/Chromium screenshots -> docs/logs/latest-visual.md
npm run new:log      # Scaffold a standardized signed Build Log entry
```

---

## Project Structure & Documentation

```text
├── src/
│   ├── components/         # FloatingAgent, LiveRagPlayground, KnowledgeGraph, SheetViewer, QuickSpark, InlineEditor...
│   ├── content/            # Git-native Markdown collections: projects/, notes/, cats/, sheets/
│   ├── data/               # site.ts, site-copy.json, slideshow.json, sparks.json, noir-memory.json
│   ├── layouts/            # BaseLayout.astro (dual-theme, PWA, SW registration, zero-cookie telemetry)
│   ├── lib/                # kitty/ (2.5D simulator), voiceInput.ts, crystallizeCard.ts, offlineSparks.ts, changeTracker.ts...
│   ├── pages/              # Astro routes, /studio/, /engineering/, /og/[...slug].svg.ts, /llms.txt.ts
│   └── styles/global.css   # Tailwind v4 + DESIGN.md tokens (@layer components < @layer utilities)
├── public/                 # manifest.webmanifest, sw.js, favicon.svg, images/
├── scripts/                # verify-pipeline.mjs, visual-check.mjs, sync-public-github.sh, backup-gdrive.sh, install-service.sh
├── docs/                   # ARCHITECTURE.md, DEPLOYMENT_AND_BACKUP_GUIDE.md, adr/ADR-001..006, sop/, logs/
├── server.py               # Single-port Python 3 server, Cloudflare Access + TOTP Dual-Auth, RAG/MCP/LLM proxy & Studio API
├── DESIGN.md               # Canonical UI Design System Guide (Atelier Paper & Observatory Night)
├── KITTY_AGENT.md          # 2.5D Autonomous Kitty Simulator Architecture Specification
├── AGENT_COWORK.md         # Guidelines for AI co-workers authoring signed logs & content
└── CONTENT_GUIDE.md        # Markdown frontmatter & collection authoring reference
```

---

*Co-built by **Kuan-Hsien Wu** and AI co-workers · Architecture decisions (`ADR-001`–`006`), rebuild runbook & 14 chronological build logs live at `/engineering/`.*
