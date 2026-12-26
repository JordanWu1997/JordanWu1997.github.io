# System Architecture Blueprint

**Platform:** Kuan-Hsien Wu — Agent-Native Personal Portfolio & Co-Work Studio  
**Public Entrypoint:** Tailscale Funnel HTTPS → `127.0.0.1:8000` (`server.py`)  
**Updated:** 2026-12-25

---

## 1. High-Level System Topology

```
                        ┌──────────────────────────────────────────────┐
                        │        Visitor / Owner Browser (PC & Phone)  │
                        │  • Static Astro Pages + Pagefind Search      │
                        │  • Nyx AI Hub (Floating / Overlay / Tile /   │
                        │    Fullscreen + 60 FPS GPU Companion)        │
                        │  • Knowledge Graph (Canvas + Yarn Physics)   │
                        │  • Studio CMS & Sparks Inbox (/studio/)      │
                        └──────────────────────┬───────────────────────┘
                                               │ HTTPS (Single Port)
                                               ▼
                        ┌──────────────────────────────────────────────┐
                        │           Tailscale Funnel (TLS Edge)        │
                        └──────────────────────┬───────────────────────┘
                                               │ HTTP 127.0.0.1:8000
                                               ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                     Python Sidecar Server (server.py)                        │
│                                                                              │
│  ┌───────────────────────────┐   ┌────────────────────────────────────────┐  │
│  │ Static File Server        │   │ Dynamic API Router                     │  │
│  │ • Serves dist/ (36+ pages)│   │ • GET  /api/health                     │  │
│  │ • /pagefind/* search idx  │   │ • POST /api/chat (Public RAG + JD)     │  │
│  │ • /llms.txt, /resume.md   │   │ • POST /api/auth/* (TOTP + Passphrase) │  │
│  │ • /api/graph.json         │   │ • CRUD /api/edit/* (Auth-gated)        │  │
│  └─────────────┬─────────────┘   │ • POST /api/edit/agent-cowork (Tools)  │  │
│                │                 │ • POST /api/edit/agent-approve (Gate)  │  │
│                │                 └──────────────┬───────────────┬─────────┘  │
└────────────────┼────────────────────────────────┼───────────────┼────────────┘
                 │                                │               │
                 ▼                                ▼               ▼
   ┌──────────────────────────┐    ┌────────────────────────┐   ┌─────────────────────────┐
   │ Build Output (dist/)     │    │ Git-Friendly Source    │   │ Private Tailscale LLM   │
   │ • Astro 5 SSG + Tailwind │    │ • src/content/{notes,  │   │ 100.78.147.70:18080/v1  │
   │   CSS v4                 │    │   projects,cats,sheets}│   │ OpenAI-compatible SSE   │
   │ • Pagefind offline index │    │ • src/data/sparks.json │   │ (Local GPU Inference)   │
   └──────────────────────────┘    │ • public/uploads/*     │   └─────────────────────────┘
                                   └────────────────────────┘
```

---

## 2. Core Subsystems

| Subsystem | Primary Files | Responsibility |
|---|---|---|
| **Static Site & Layouts** | `src/layouts/BaseLayout.astro`, `src/styles/global.css`, `src/pages/*` | Responsive editorial portfolio (Atelier Paper Light / Observatory Night Dark), Tailwind CSS v4 with layered `@layer components`, and `interactive-widget=resizes-content` mobile viewport contract. |
| **Typed Content Store** | `src/content.config.ts`, `src/content/{projects,notes,cats,sheets}/`, `src/data/` | Zod-validated Markdown collections for Case Studies, Engineering/Build Logs, Movie/Book/Diary notes, Cat Albums, Music Sheets, plus JSON stores for Sparks Inbox and Cover Slideshow. |
| **Agent-Native Endpoints** | `src/pages/llms.txt.ts`, `src/pages/llms-full.txt.ts`, `src/pages/resume.md.ts`, `src/pages/api/agent/manifest.json.ts`, `src/pages/api/graph.json.ts` | Machine-readable portfolio discovery, full context corpus, structured resume, and knowledge-graph topology for external AI agents and crawlers. |
| **Nyx All-in-One AI Hub** | `src/components/FloatingAgent.astro`, `src/components/QuickSpark.astro` | Unified `⌘K` workspace combining Public Q&A, Recruiter JD Match, offline Pagefind search, Owner Voice/NL CRUD, 4 desktop window modes (`Float`, `Overlay`, `Tile`, `Full`), and 60 FPS GPU-composited kitty companion. |
| **Co-Work Studio CMS** | `src/pages/studio.astro`, `src/components/InlineEditor.astro` | Owner-only browser IDE with 4 workspaces (`📝 Content`, `⚡ Sparks`, `🖼️ Media`, `🏠 Hero`), Jupyter-like Markdown cells, multi-image uploader, autocomplete, and on-page Notion-style click-to-edit. |
| **Knowledge Graph** | `src/components/KnowledgeGraph.astro`, `src/pages/graph.astro` | Force-directed interactive graph linking projects, notes, tags, and collections, with `ResizeObserver` tiling support and interactive Kitty Yarn Ball physics. |
| **Sidecar API & Auth** | `server.py` | Single-port server hosting static `dist/` plus SSE LLM streaming, TOTP + passphrase authentication (with optional trusted-device cookie), file/media/spark CRUD, rebuild orchestration, and server-enforced deletion approval. |
| **Automated Dev Pipeline** | `scripts/verify-pipeline.mjs`, `package.json`, `docs/sop/` | 5-gate verification suite (Schema/Privacy → Build/Pagefind → CSS/Endpoints → PC+Mobile VM JS Runtime → Live Server/Security Contract) producing traceable reports. |

---

## 3. Security & Privacy Boundaries

1. **Private Host-Only Files (Never Served or Built into `dist/`):**
   - `material/` — Private source assets & raw documents.
   - `.env` — Owner passphrase & runtime secrets.
   - `.studio_auth.json` — TOTP secret, password hashes, and active trusted-device records.
2. **Authentication Model:**
   - Every `/api/edit/*` route requires an authenticated `HttpOnly` session cookie obtained via **Passphrase + 6-digit TOTP** (or a verified trusted-browser token + 6-digit TOTP).
3. **Human-in-the-Loop Deletion Gate:**
   - Destructive LLM tools (`delete_entry`, `delete_media`, `delete_spark`) NEVER execute immediately. `server.py` pauses the tool call, stores a pending approval token, emits an `approval_required` SSE card in Nyx, and executes only after an explicit `POST /api/edit/agent-approve` confirmation by the authenticated owner.

---

## 4. Architecture Decision Records (ADR Index)

| ID | Title | Status |
|---|---|---|
| [ADR-001](./adr/ADR-001-static-astro-plus-python-sidecar.md) | Static Astro SSG + Single-Port Python Sidecar Server | Accepted |
| [ADR-002](./adr/ADR-002-tailscale-llm-and-approval-gated-crud.md) | Private Tailscale LLM Proxy & Server-Enforced Deletion Approval | Accepted |
| [ADR-003](./adr/ADR-003-mobile-viewport-and-css-layer-contract.md) | Mobile Virtual-Keyboard Viewport Contract & Tailwind v4 Layering | Accepted |
| [ADR-004](./adr/ADR-004-page-native-element-interaction-and-composer.md) | Dedicated Settings Tab, Modern 2-Tier Composer & Page-Native Element Interaction | Accepted |
| [ADR-005](./adr/ADR-005-observability-mcp-diffs-and-multimodal-cowork.md) | Agent Observability Traces, Public Read-Only MCP Endpoint, Unified Diffs & Multimodal Auto-Fill | Accepted |
