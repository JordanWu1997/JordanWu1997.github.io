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

## System Architecture

```mermaid
flowchart TD
  subgraph Client["Client Layer · Dual-Track RWD (PC 1280x800 & Phone 390x844 · Offline-First PWA)"]
    A["Astro 5 SSG + Tailwind v4\nAtelier Paper / Observatory Night\nPagefind Offline Search"]
    B["Noir AI Hub (⌘K)\nChat · Search · Voice · Page Picker\n2.5D Physics Kitty Playground"]
    C["Co-Work Studio CMS (/studio/)\nNotion Cells · YAML Form · Git History\n🤖 LLM Control · 📬 Inbox · 📊 Insights"]
    D["Interactive Views\nKnowledge Graph · Live RAG Demo\nTailored Resume · Sheet Practice Mode"]
  end

  subgraph Sidecar["Single-Port Python 3 Sidecar · server.py (127.0.0.1:8000 behind Tailscale Funnel)"]
    E["Static dist/ + Dynamic OG SVGs\nService Worker (/sw.js) + PWA Manifest"]
    F["Public AI & Discovery APIs\n/api/chat · /api/text-assist · /api/rag/inspect\n/api/mcp (JSON-RPC 2.0) · /api/agent/evals"]
    G["TOTP + Passphrase Auth Gate (401)\n/api/edit/* CRUD · Approval-Gated Delete\nLLM Settings & Live Rate-Limit Tuner"]
    H["Git-Native & Local State\nMarkdown Content · sparks.json · noir-memory.json\nZero-Cookie Telemetry · Private Contact Inbox"]
  end

  subgraph Model["Private OpenAI-Compatible /v1 Runtime (Tailscale / Local)"]
    I["OpenAI-Compatible LLM Endpoint\n/v1/models · /v1/chat/completions (SSE + Tools + VLM)\nOptional /v1/embeddings & /v1/audio/transcriptions"]
  end

  Client <-->|"HTTPS · Tailscale Funnel"| Sidecar
  Sidecar <-->|"Private Tailscale / LAN"| Model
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

## Quick Start

> If Node.js is installed under `~/.local/node`, ensure it is on your `PATH`.

```bash
export PATH="$HOME/.local/node/bin:$PATH"

# 1. Install dependencies
npm install

# 2. Initialize owner TOTP + passphrase auth for Studio (/studio/)
python3 server.py --init-auth

# 3. Build static Astro site + Pagefind offline search index
npm run build

# 4. Serve dist/ + APIs on a single port (default 8000)
python3 server.py --port 8000 --bind 127.0.0.1 --dir dist
```

Open **http://127.0.0.1:8000/** (or expose port `8000` via `tailscale funnel 8000`).

### 24/7 Production Daemon (`systemd --user`)

```bash
bash scripts/install-service.sh
```

Installs [scripts/khw-web.service](./scripts/khw-web.service) with `Restart=always` and `loginctl enable-linger` so the site stays online across reboots.

### Deploying Static Mirror to GitHub Pages

The repository includes [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml), which builds `dist/` and deploys to GitHub Pages on every push to `main` (or manual `workflow_dispatch`).

- **GitHub Pages (static mirror):** Serves the complete editorial site, **Pagefind** offline search, interactive **Knowledge Graph**, **2.5D Noir kitty playground**, dynamic OG SVG cards, and `/llms.txt` / `/resume.md`.
- **Self-hosted `server.py` + Tailscale Funnel (full stack):** Adds live OpenAI-compatible LLM chat, Hybrid RAG inspection, MCP server (`/api/mcp`), TOTP-protected Studio CMS (`/studio/`), Contact Inbox, and zero-cookie telemetry.

### Importing Existing Markdown / Obsidian / Notion Notes

```bash
# Preview without writing (preserves original created dates & [[wikilinks]])
node scripts/import-kb.mjs /path/to/notes --type=engineering --tag=obsidian --dry-run

# Write into src/content/notes/ and copy relative images into public/images/uploads/
node scripts/import-kb.mjs /path/to/notes --type=engineering --tag=obsidian
```

---

## Configuration & Security Model

Runtime secrets and private data live strictly in `0600` gitignored dotfiles (never bundled into `dist/` or backup ZIPs):

| File / Env Var | Purpose |
| --- | --- |
| `.env` (`LLM_BASE_URL`, `LLM_API_KEY`, `STUDIO_PASSPHRASE`, `WHISPER_API_BASE`) | Base environment defaults |
| `.studio_auth.json` | Salted passphrase hash, TOTP secret, session & trusted-device keys |
| `.llm_settings.json` | Live OpenAI-compatible `/v1` entrypoint, reasoning, sampling & rate-limit settings |
| `.contact_messages.json` | Private `/contact/` inquiry inbox (owner-only via Studio) |
| `.site_telemetry.json` | Zero-cookie, zero-PII local page/feature counters (owner-only via Studio) |

- Every `/api/edit/*` route enforces same-origin checks + signed `HttpOnly; SameSite=Strict` session cookies (returning `401` when unauthenticated).
- Public AI routes (`/api/chat`, `/api/text-assist`, `/api/rag/inspect`, `/api/mcp`, `/api/voice/transcribe`, `/api/contact`) are protected by a live-tunable sliding-window per-IP + global rate limiter.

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
├── scripts/                # verify-pipeline.mjs, visual-check.mjs, import-kb.mjs, new-log.mjs, khw-web.service
├── docs/                   # ARCHITECTURE.md, adr/ADR-001..005, sop/DEVELOPMENT_SOP.md, logs/
├── server.py               # Single-port zero-dependency Python 3 server, RAG/MCP/LLM proxy & Studio API
├── DESIGN.md               # Canonical UI Design System Guide (Atelier Paper & Observatory Night)
├── KITTY_AGENT.md          # 2.5D Autonomous Kitty Simulator Architecture Specification
├── AGENT_COWORK.md         # Guidelines for AI co-workers authoring signed logs & content
└── CONTENT_GUIDE.md        # Markdown frontmatter & collection authoring reference
```

---

*Co-built by **Kuan-Hsien Wu** and AI co-workers · Architecture decisions & 13 chronological build logs live at `/engineering/`.*
