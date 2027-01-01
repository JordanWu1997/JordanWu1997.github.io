# System Architecture Blueprint

**Platform:** Purrfolio — Kuan-Hsien Wu’s Agent-Native Personal Observatory, Portfolio & Second Brain  
**Public Entrypoint:** Cloudflare Tunnel + Cloudflare Access RS256 Dual-Auth (`https://www.jordankhwu.dev`) → `127.0.0.1:8000` (`server.py` / `khw-web.service`)  
**Version:** `v6.2` · **Updated:** 2026-12-31

---

## 1. High-Level System Topology

```
                  ┌──────────────────────────────────────────────────┐
                  │      Visitor / Owner Browser (PC & Phone PWA)    │
                  │  • Astro 5 SSG + Tailwind v4 + Pagefind Offline  │
                  │  • Noir AI Hub (⌘K): Ask / Co-Work / Call Mode   │
                  │  • 1-Thumb Phone Docks · Cat ON/OFF · KB Guards  │
                  │  • Studio CMS (/studio/): Quick Capture / Queue  │
                  │  • Knowledge Graph (Canvas + Node Perching)      │
                  └────────────────────────┬─────────────────────────┘
                                           │ HTTPS (Full SSL)
                                           ▼
                  ┌──────────────────────────────────────────────────┐
                  │      Cloudflare Edge (www.jordankhwu.dev)        │
                  │  • cloudflared QUIC Tunnel (zero open ports)     │
                  │  • Cloudflare Access: /studio & /api/edit (302)  │
                  └────────────────────────┬─────────────────────────┘
                                           │ HTTP 127.0.0.1:8000
                                           ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│           Tier 1 · Python Sidecar (server.py · khw-web.service)                  │
│                                                                                  │
│  ┌─────────────────────────┐  ┌───────────────────────┐  ┌────────────────────┐  │
│  │ Static & Agent Routes   │  │ agent_policy.py       │  │ vault_index.py     │  │
│  │ • dist/ (85+ pages)     │  │ • .agent_security.json│  │ • SQLite FTS5      │  │
│  │ • /pagefind/* index     │  │ • Audience isolation  │  │ • EN + CJK bigrams │  │
│  │ • /api/mcp (JSON-RPC)   │  │ • Injection screening │  │ • SQL visibility   │  │
│  │ • /api/rag/inspect      │  │ • Zero shell tools    │  │   ='public' filter │  │
│  │ • /llms.txt, /resume.md │  │ • Per-tool block list │  │ • Links/Resurface  │  │
│  └────────────┬────────────┘  └───────────┬───────────┘  └─────────┬──────────┘  │
│               │                           │                        │             │
│  ┌────────────┴───────────────────────────┴────────────────────────┴──────────┐  │
│  │ Dynamic APIs & Dual-Auth (CF Access RS256 JWKS + Local TOTP Fallback)      │  │
│  │ • Public: /api/chat (Ask), /api/text-assist, /api/agent/evals, /api/contact│  │
│  │ • Owner:  /api/edit/* (CRUD, atomic archiveSparkIds, pending/revert, audit,│  │
│  │           clip-url SSRF-safe, suggest-links, resurface, agent-cowork SSE)  │  │
│  │ • Builds: staged atomic run_site_build() (preserves live dist/ on failure) │  │
│  └───────────────────────┬─────────────────────────┬──────────────────────────┘  │
└──────────────────────────┼─────────────────────────┼─────────────────────────────┘
                           │                         │
         ┌─────────────────┴───────┐      ┌──────────┴──────────────────────┐
         ▼                         ▼      ▼                                 ▼
┌─────────────────────┐  ┌────────────────────────┐  ┌──────────────────────────────┐
│ Git-Native Store    │  │ 5-Layer LLM Ontology   │  │ Tier 2 & Tier 3 Ops          │
│ • src/content/*     │  │ (OpenAI-Compatible /v1)│  │ • Tier 2: sync-public-github │
│ • src/data/*.json   │  │ 01 Vision / VLM Bridge │  │   → Purrfolio + github.io    │
│ • public/uploads/*  │  │ 02 Audio STT (Whisper) │  │   (Work/Resume/System ONLY)  │
│ • .vault_index.     │  │ 03 Audio TTS+TalkBack  │  │ • Tier 3: backup-gdrive.sh   │
│   sqlite (derived)  │  │ 04 Core LLM (Tailscale)│  │   → 03:30 mirror + 30d tars  │
└─────────────────────┘  │ 05 Firecrawl Web API   │  │   (+ optional gdrive-crypt:) │
                         └────────────────────────┘  └──────────────────────────────┘
```

---

## 2. Core Subsystems

| Subsystem | Primary Files | Responsibility |
|---|---|---|
| **Static Site & Layouts** | `src/layouts/BaseLayout.astro`, `src/styles/global.css`, `src/lib/publication.js`, `src/data/profile.ts`, `DESIGN.md` | Pre-rendered **85+ page** portfolio (Atelier Paper / Observatory Night), `@layer components < @layer utilities` discipline, build-time `draft: true` stripping, `interactive-widget=resizes-content` contract, `html.kb-open` popup keyboard guards, and right-handed **Phone Viewer Bottom Dock** (`[Home \| Work \| Ask/Search \| Notes \| More]`). |
| **Noir All-in-One AI Hub & Voice** | `src/components/FloatingAgent.astro`, `src/lib/agentHistory.ts`, `src/lib/voiceInput.ts`, `src/lib/kitty/*`, `KITTY_AGENT.md` | Unified `⌘K` workspace with **separate Visitor Ask vs Owner Co-Work histories**, **Hands-Free Call Mode** (voice barge-in + 1:1 sentence-chunked live karaoke highlights), chat-native **Crystallize**, toggleable daily **Sparks**, full-history **Draft Note**, safe `navigate_to_page`, URL-clip pill, persistent **`🐱 Cat: ON/OFF`** toggle, and 2.5D physics Noir with graph node perching & 2-row corner care dock. |
| **Co-Work Studio CMS** | `src/pages/studio.astro`, `src/components/InlineEditor.astro`, `src/lib/quickCapture.ts`, `src/lib/markdownPreview.ts` | Icon-first workspace tabs + **5-Layer LLM Ontology** (`/studio/?view=llm`: VLM Bridge, STT, TTS, Core LLM, Firecrawl, RAG/Memory, Rate Limits, Diagnostics), **Agent Security** view (`/studio/?view=security`), Phone Studio **1-thumb Bottom Dock** + **Quick Capture** bottom sheet (Thought / URL / Photo), **Publish Queue & Audit** modal with per-file Revert, **`🔗 Suggest Links`**, **`🕰 Resurface & Reflect`**, and Git history/restore. |
| **Security & Audience Isolation** | `agent_policy.py`, `.agent_security.json`, `server.py` | Fail-closed **Cloudflare Access RS256 JWKS + TOTP Dual-Auth**, independent Visitor Ask & Public MCP allowlists, Owner global stop & per-tool blocks, EN/繁中 prompt-injection screening (`standard` / `strict`), zero shell tools, SSRF-safe URL clipping, and sliding-window rate limiting (`CF-Connecting-IP` aware). |
| **SQLite FTS5 PKM Vault** | `vault_index.py`, `.vault_index.sqlite`, `.agent_audit.jsonl`, `src/data/noir-memory.json` | Local rebuildable SQLite `FTS5` index with English + CJK bigrams and strict SQL `WHERE visibility = 'public'` isolation, `suggest_wikilinks()`, `resurface_items()`, atomic `archiveSparkIds` changesets, **Typed Memory** (`pinned`, `sourcePath`, 30-day `goal` expiry), and append-only mutation audit log. |
| **Knowledge Graph & Agent Endpoints** | `src/components/KnowledgeGraph.astro`, `src/pages/llms.txt.ts`, `src/pages/api/graph.json.ts` | Force-directed interactive graph (with Noir node perching & yarn-ball physics) plus `/llms.txt`, `/llms-full.txt`, `/resume.md`, `/api/agent/manifest.json`, `/api/agent/tools.json`, `/api/rag/inspect`, and JSON-RPC 2.0 `/api/mcp`. |
| **3-Tier Ops & Verification Suite** | `scripts/sync-public-github.sh`, `scripts/backup-gdrive.sh`, `scripts/verify-pipeline.mjs`, `tests/test_*.py` | Public GitHub showcase + `github.io` static fallback (`PUBLIC_SHOWCASE_ONLY=1`), daily 03:30 `rclone` Google Drive backups, **35 Python unit tests** (`security`, `agent`, `viewer_ask`, `vault_pkm`), publication tests (`scripts/test-publication.mjs`), and **6-gate Dual-Track PC + Phone verification pipeline**. |

---

## 3. Security & Privacy Boundaries

1. **Private Host-Only Files (Never Served, Built into `dist/`, or Exported to Public GitHub):**
   - `material/` — Private source assets & raw documents.
   - `.env` — Passphrase, API keys, and Cloudflare Access RS256 config (`CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`, `CF_ACCESS_ALLOWED_EMAIL`).
   - `.studio_auth.json` — TOTP secret, salted passphrase hashes, and trusted-device records.
   - `.llm_settings.json` — Live OpenAI-compatible `/v1` entrypoints, keys, VLM/STT/TTS/Firecrawl configs & rate limits.
   - `.agent_security.json` — Server-enforced Visitor Ask, Public MCP, Owner Co-Work tool blocks & screening rules.
   - `.agent_audit.jsonl` — Append-only owner & agent mutation audit log.
   - `.vault_index.sqlite` — Derived local SQLite `FTS5` search & link index (contains both public and private entries locally; public queries enforce `WHERE visibility = 'public'` in SQL).
   - `.contact_messages.json` & `.site_telemetry.json` — Private inquiry inbox & zero-cookie local counters.
2. **Dual-Auth Model:**
   - Every `/api/edit/*` route is blocked at Cloudflare's edge (`HTTP 302`) and requires either a verified Cloudflare Access RS256 JWT (`CF_Authorization` / `Cf-Access-Jwt-Assertion`) or a signed local `HttpOnly; SameSite=Strict` TOTP session cookie (`HTTP 401` otherwise).
3. **Audience Isolation & Human-in-the-Loop Safety:**
   - Public Ask (`POST /api/chat`) and MCP (`POST /api/mcp`) only see published content and explicitly permitted read tools; **no shell tool exists** for either audience.
   - Destructive owner tools (`delete_entry`, `delete_media`, `delete_spark`, `delete_slideshow_slide`) pause in `server.py` and require explicit `POST /api/edit/agent-approve` confirmation after unified diff review.
   - External URL clipping (`POST /api/edit/clip-url`) blocks private/loopback/metadata IP ranges (SSRF guard).

---

## 4. Architecture Decision Records (ADR Index)

| ID | Title | Status |
|---|---|---|
| [ADR-001](./adr/ADR-001-static-astro-plus-python-sidecar.md) | Static Astro SSG + Single-Port Python Sidecar Server | Accepted |
| [ADR-002](./adr/ADR-002-tailscale-llm-and-approval-gated-crud.md) | Private Tailscale LLM Proxy & Server-Enforced Deletion Approval | Accepted |
| [ADR-003](./adr/ADR-003-mobile-viewport-and-css-layer-contract.md) | Mobile Virtual-Keyboard Viewport Contract & Tailwind v4 Layering | Accepted |
| [ADR-004](./adr/ADR-004-page-native-element-interaction-and-composer.md) | Dedicated Settings Tab, Modern 2-Tier Composer & Page-Native Element Interaction | Accepted |
| [ADR-005](./adr/ADR-005-observability-mcp-diffs-and-multimodal-cowork.md) | Agent Observability Traces, Public Read-Only MCP Endpoint, Unified Diffs & Multimodal Auto-Fill | Accepted |
| [ADR-006](./adr/ADR-006-three-tier-ops-cloudflare-access-and-rclone.md) | 3-Tier Production Topology — Cloudflare Tunnel + Access Dual-Auth, Leak-Proof GitHub Showcase & Daily rclone Backup | Accepted |
| [ADR-007](./adr/ADR-007-audience-isolation-policy-and-sqlite-pkm-vault.md) | Audience Isolation Policy Engine & SQLite FTS5 PKM Vault | Accepted |
| [ADR-008](./adr/ADR-008-modular-httyc-companion-25d-3d-and-perf.md) | Standalone HTTYC Companion Extraction, Dual 2.5D/3D Renderers & 60fps Zero-Reflow Runtime | Accepted |
| [ADR-009](./adr/ADR-009-agent-memory-palace-spatial-sqlite-rag.md) | Spatial Agent Memory Palace on Rebuildable SQLite FTS5 & Human-Gated Sleep Consolidation | Accepted |

---

## 5. Shipped Memory Palace (`v6.2` · ADR-009)

Built directly atop `vault_index.py` (`.vault_index.sqlite`), the **Agent Memory Palace** (`memory_palace.py` + `src/data/palace-rooms.json`) organizes long-term owner and agent knowledge spatially across **3 navigable layers (`Wing → Room → Shelf → Locus + Corridors`)** and **3 cognitive tiers** (Working, Episodic `21d`, Semantic `90d` / `pinned`):
1. **Rooms / Shelves / Loci / Corridors Schema:** Rebuildable derived SQLite tables (`palace_rooms` with `shelves_json`, `palace_loci` with `shelf_id`, `palace_loci_fts`, `palace_corridors`, `palace_consolidation_queue`) with automatic `ALTER TABLE` migration guards.
2. **4-Stage Explainable Palace-RAG (`recall(..., explain=True, reranker=...)`):** Room Router (+ `current_path` prior) → Shelf-grouped BM25 × salience/recency decay + 1-hop corridors (`weight >= 0.5`) → RRF (`k=60`) global `FTS5` fallback + optional Cross-Encoder Reranker API (`/v1/rerank`, disabled by default in Studio Stage 05) → audience-filtered context & `Palace:` trace chips. Exposed publicly (read-only, strictly `audience='public'` when unauthenticated) via `POST /api/palace/trace`.
3. **Hard Visibility Invariant:** Corridors are `public` **only** when both endpoints are `public`; public `/api/graph.json` exports only `wing === 'public'` rooms + `shelves[]`, and owner private overlays load live via authenticated `GET /api/edit/palace`.
4. **Interactive Floorplan & RAG Learning Lab (`/graph/?palace=1`):** Non-overlapping architectural blueprint chambers (`3×2` PC / `2×3` Phone) subdivided into **Shelves**, bundled doorway corridors, interactive Room Investigation Drawer, and a **4-stage animated RAG Trace stepper** (`1. Route → 2. Salience → 3. Corridors → 4. Prompt`). Full guide at `/notes/how-memory-palace-rag-works/`.
5. **Manual 1-Tap Sleep Consolidation:** Studio's 3-tab `#studio-memory-modal` queues Spark clusters, expired unpinned goals (`>= 30d`), and missing `[[wikilink]]` corridors for explicit owner review (**Approve Memory**, **Save Draft Note**, or **Dismiss**).
4. **Visual `/graph/` Palace Mode:** Interactive room-clustered view inside `/graph/` where **Noir** can patrol rooms, nap in favorite loci, and highlight active retrieval paths.
