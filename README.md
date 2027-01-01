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
      <p align="center"><strong>Live System Engineering Hub (<code>/engineering/</code>)</strong><br/>SVG topology, 8 ADRs, Dual-Track PC+Phone SOP &amp; signed AI build logs</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/assets/demo-httyc-stickers.png" alt="OOP Cat Actions & LINE-Sticker Studio on /kitty/ — 58 animated stickers and inline StickerInspector tuner" />
      <p align="center"><strong>OOP Cat Actions &amp; LINE-Sticker Studio (<code>/kitty/</code>)</strong><br/><code>CatAction</code> + <code>ActionRegistry</code>, per-action sound/text/keyword/auto-roam tuner, pose cloning &amp; JSON packs</p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/assets/demo-httyc-3d-light.png" alt="Decoupled 2.5D and Three.js 3D Companion on /kitty/ — Obsidian coat running on a light-mode page" />
      <p align="center"><strong>Decoupled 2.5D ↔ Three.js 3D Companion (<code>/kitty/</code>)</strong><br/>Obsidian coat on light-mode page, 360° orbit, <code>🧪 Test Loop</code> &amp; Kitty Talkback</p>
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

### Agent Interactions Flowchart

```mermaid
flowchart TD
  subgraph Entry["01 · Entry & Input Surfaces (PC & Phone)"]
    P["Universal Pick (Alt+P)\nImage / Card / Text · Canvas Resize"]
    H["Noir AI Hub (⌘K)\nChat · STT Voice · Call Mode · Talk Back"]
    S["Studio & Inline Editor\n10 AI Tools · /btw · Image Write"]
    M["External Agents / MCP\n/api/mcp · /api/rag/inspect · /llms.txt"]
  end

  subgraph Gate["02 · Audience Isolation & Policy Gate (server.py + agent_policy.py)"]
    PUB["Public Visitor Lane (Read-Only · 0 Shell)\n/api/chat · /api/text-assist · /api/mcp\nRate Limit → screen_agent_text → Public FTS5 + Web Search"]
    OWN["Owner Auth Lane (CF RS256 + TOTP · 0 Shell)\n/api/edit/agent-cowork · ai-assist · btw · image-write\nFull Vault + noir-memory.json + Sparks + Opt. Firecrawl"]
  end

  subgraph Vision["03 · Modular Vision & Multimodal Router"]
    CHK["Input & Modality Check\nlocal /images/ or dataUrl · checks input_modalities"]
    NAT["Native Vision LLM\nimage_url + Visual Grounding prompt"]
    BRG["VLM Caption Bridge\nAux VLM (LRU cache) → image_caption → Core LLM"]
    DIAG["Instant Diagnostic\nnative_unsupported / off → /studio/?view=llm"]
  end

  subgraph Exec["04 · Execution & Human-in-the-Loop Gates"]
    VSSE["Visitor SSE & Feedback\nTokens + Trace (TTFT, tok/s) · Safe Navigate · TTS · Spark"]
    PROP["Writing Proposal & /btw\nInline Diff Block: Replace · Append · + Cell · Undo"]
    TOOL["Owner Tool Loop & Approval\nWrites → Git + Queue · Deletes → Pause + Diff Confirm"]
  end

  subgraph Persist["05 · Persistence & Staged Atomic Publish"]
    GIT["Git-Native Store & Pending Queue\nsrc/content/* · sparks.json · Revert · Audit Log"]
    BLD["Staged Atomic run_site_build()\nAstro 5 + Pagefind + SQLite Vault (preserves dist/ on error)"]
  end

  P --> PUB
  H --> PUB
  H --> OWN
  S --> OWN
  M -.-> PUB

  PUB --> CHK
  OWN --> CHK

  CHK -->|"Multimodal"| NAT
  CHK -->|"Text-only + Aux VLM"| BRG
  NAT -.->|"HTTP 400/500 fallback"| BRG
  CHK -->|"No vision / disabled"| DIAG
  BRG -.->|"VLM unreachable"| DIAG

  NAT --> VSSE
  BRG --> VSSE
  DIAG --> VSSE
  NAT --> PROP
  BRG --> PROP
  NAT --> TOOL
  BRG --> TOOL

  PROP --> GIT
  TOOL --> GIT
  TOOL --> BLD
  GIT --> BLD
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
- **Unified `⌘K` Assistant (PC & Phone):** 4 desktop layouts (`Float`, `Overlay`, `True Tiling Sidebar`, `Fullscreen`), isolated Visitor Ask vs Owner Co-Work histories (`src/lib/agentHistory.ts`), right-handed **Phone Viewer bottom dock** (`[Home | Work | Ask/Search | Notes | More]`), persistent **`🐱 Cat: ON/OFF`** toggle, popup keyboard guards (`html.kb-open`), and graceful offline fallback to **Pagefind** search if the LLM is asleep.
- **Voice-First & Hands-Free Call Mode:** Short-tap quick dictation + long-press continuous recording (`REC ∞`), bilingual **EN / 繁體中文** toggle, split **Audio STT (Whisper)** & **OpenAI TTS + Talk Back**, **Hands-Free Call Mode** with voice barge-in & **1:1 sentence-chunked live karaoke highlights**, and 1-tap **✓ Fix Typos** / **✨ Summarize** draft cleanup.
- **Human-in-the-Loop Thought Crystallizer & Chat-Native PKM:** Speak or jot rough thoughts → **💎 Crystallize** directly on both user and agent messages, bookmark toggleable daily **🔖 Sparks**, collect full conversations into **📝 Draft Note**, or let Noir safely navigate via `navigate_to_page`.
- **Approval-Gated Agent CRUD & Audience Isolation:** Server-enforced capability policies in `agent_policy.py` (`.agent_security.json`, per-tool blocks, prompt-injection screening, zero shell tools), atomic `archiveSparkIds` changesets, **Pending Publish Queue + per-file Revert**, staged atomic `run_site_build()`, and deletion pauses requiring explicit owner confirmation.
- **5-Layer Agent LLM Ontology (`/studio/?view=llm`):** Uniform OpenAI-compatible `/v1` controls across **Vision/VLM Bridge** (`vlmImageMaxDim`), **Audio STT**, **Audio TTS & Talk Back**, **Core LLM** (probe + Reasoning ON/OFF + effort), **Web Search / Firecrawl** (+ debugger), **RAG & Memory**, **Rate Limits**, and **Agent Security** (`/studio/?view=security`).
- **Persistent Typed Memory (`noir-memory.json`):** Transparent, owner-editable preferences (`pinned`, `sourcePath`, 30-day `goal` expiry) injected into Co-Work, AI Assist, and Crystallizer prompts.

### 3. Second Brain, Studio CMS & Daily Collections
- **Icon-First Co-Work Studio (`/studio/`):** Flat workspace tabs (`Notes`, `Sparks`, `Work`, `Cats`, `Sheets`, `Media`, `Hero`, `LLM`), **Phone 1-thumb dock + Quick Capture sheet** (Thought / URL / Photo), **Publish Queue & Audit** modal with per-file Revert, in-editor **`🔗 Suggest Links`**, Sparks **`🕰 Resurface & Reflect`**, Notion preview-to-edit flow, 2-mode ordered YAML questionnaire ↔ raw YAML, Jupyter-style collapsible Markdown cells with `/` slash AI & live LCS diffs, and Git history/restore.
- **Local SQLite FTS5 PKM Vault (`vault_index.py`):** Rebuildable `.vault_index.sqlite` index with English + CJK bigrams and strict SQL-level `WHERE visibility = 'public'` isolation powering fast public/private search, wikilink suggestions, and resurfacing.
- **NotebookLM-Style Multi-Note Synthesis & Site Gardener:** Select 2–6 notes (`☑ Synthesize`) or trigger **🗓 Weekly Journal Digest** to synthesize Sparks + notes into a new cited entry; run **🌿 AI Site Gardener** to catch broken `[[wikilinks]]`, orphans, stale sparks, and unused media.
- **Offline-First Phone PWA (`manifest.webmanifest` + `sw.js`):** Installable on Android/iOS with home-screen shortcuts (`Voice Ask`, `Quick Spark`, `Studio`) and an auto-syncing offline Spark queue (`src/lib/offlineSparks.ts`).
- **Long-Note Archive & Knowledge Graph (`/notes/`, `/graph/`):** 54+ bilingual notes (including 34 archived Notion pages with original 2020–2022 `created_time` timestamps preserved), Visual Culture Shelves (`List` / `Shelf`), Memory Lane, Reading Time, collapsible TOC, progressive KaTeX math rendering, Related Notes, and an interactive 124-node force-directed graph.
- **Smart Importer & Zero-Lock-In Backup:** CLI (`scripts/import-kb.mjs`) + browser `📥 Import .md` dropzone preserving creation dates & `[[wikilinks]]`, plus 1-click **📦 Export Full Backup (`.zip`)** in Studio.
- **Cat Albums & Sheet Music Practice Mode:** Drag-and-drop multi-photo cat upload with zero-dependency JPEG EXIF date parsing; music sheet viewer with 2-page spread, warm/night filters, **touch-swipe page turns**, **hands-free auto-scroll**, **Web Audio BPM metronome**, and per-song saved tempo.

### 4. Standalone HTTYC Companion SDK & LINE-Sticker Studio (`/kitty/`)
- Extracted Noir into the independent [JordanWu1997/HTTYC](https://github.com/JordanWu1997/HTTYC) SDK (`apiVersion = 1`), synced via `npm run sync:httyc` and cleanly decoupled from the AI chatbot — all website-mutating LLM tools stay strictly inside Purrfolio, with an optional disabled-by-default read-only `/v1/*` OpenAI gateway in Studio.
- Dedicated **`/kitty/`** page featuring 58 anatomically audited behaviors, Volumetric 2.5D + lazy-loaded **Three.js 3D switcher** (`httyc/3d`), decoupled Calico/Obsidian coat, **`🧪 Test Loop`**, Kitty Talkback textbox, bundled real `meow.mp3` audio, pluggable Care Station & Toy World Objects (`Instant` vs. `World Objects` + optional `Trace Mouse`), and 60fps zero-reflow physics.
- **OOP `CatAction` & LINE-Sticker Studio:** Visual 58-sticker browser with animated lazy-loaded GIF previews (`public/images/httyc/stickers/`), inline `⚙` `StickerInspector` (per-action sound URL/upload/pitch/volume/clip max, emotes, talkback reply & keywords, duration, auto-roam weight), **`✨ Clone as New Sticker`**, and portable JSON Sticker Pack Export/Import.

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
| `.llm_settings.json` | Live OpenAI-compatible `/v1` entrypoint, VLM/STT/TTS/Firecrawl configs, reasoning & rate-limit settings |
| `.agent_security.json` | Server-enforced Visitor Ask, Public MCP, Owner Co-Work tool blocks & screening rules |
| `.agent_audit.jsonl` | Append-only owner & agent mutation audit trail |
| `.vault_index.sqlite` | Derived local SQLite `FTS5` EN+CJK search & link index |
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
- `/kitty/` — Standalone HTTYC Companion Playground, LINE-Sticker Studio, World Objects & 2.5D/3D Switcher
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
python3 -m unittest discover -s tests -p "test_*.py" -v  # 52 unit tests (security, agent, viewer Ask, SQLite PKM vault, /v1 gateway, writing assistant)
node scripts/test-publication.mjs                       # Build-time draft & private isolation checks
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
│   ├── data/               # site.ts, profile.ts, site-copy.json, slideshow.json, sparks.json, noir-memory.json
│   ├── layouts/            # BaseLayout.astro (dual-theme, Phone dock, cat toggle, kb-open guards, PWA, SW)
│   ├── lib/                # agentHistory.ts, quickCapture.ts, publication.js, voiceInput.ts...
│   ├── pages/              # Astro routes, /kitty/, /studio/, /engineering/, /og/[...slug].svg.ts, /llms.txt.ts
│   ├── styles/global.css   # Tailwind v4 + DESIGN.md tokens (@layer components < @layer utilities)
│   └── vendor/httyc/       # Synced standalone HTTYC SDK (httyc.es.js, httyc-3d.es.js, httyc.css, index.d.ts)
├── public/                 # manifest.webmanifest, sw.js, favicon.svg, images/httyc/stickers/, sounds/httyc/
├── scripts/                # sync-httyc.mjs, verify-pipeline.mjs, test-publication.mjs, sync-public-github.sh, backup-gdrive.sh...
├── tests/                  # test_security.py, test_agent.py, test_viewer_ask.py, test_vault_pkm.py, test_openai_gateway.py, test_writing_assistant.py...
├── docs/                   # ARCHITECTURE.md, DEPLOYMENT_AND_BACKUP_GUIDE.md, adr/ADR-001..008, sop/, logs/
├── server.py               # Single-port Python 3 server, Dual-Auth, 5-layer LLM proxy, atomic builds & Studio API
├── agent_policy.py         # Server-enforced audience isolation, tool blocks & prompt-injection screening
├── vault_index.py          # Local SQLite FTS5 EN+CJK PKM index with SQL public-visibility isolation
├── DESIGN.md               # Canonical UI Design System Guide (Atelier Paper & Observatory Night)
├── KITTY_AGENT.md          # 2.5D Autonomous Kitty Simulator Architecture Specification
├── AGENT_COWORK.md         # Guidelines for AI co-workers authoring signed logs & content
└── CONTENT_GUIDE.md        # Markdown frontmatter & collection authoring reference
```

---

*Co-built by **Kuan-Hsien Wu** and AI co-workers · Architecture decisions (`ADR-001`–`008`), rebuild runbook & 18 chronological build logs live at `/engineering/`.*
