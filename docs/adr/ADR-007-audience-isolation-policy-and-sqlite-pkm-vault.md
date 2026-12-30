# ADR-007: Audience Isolation Policy Engine & SQLite FTS5 PKM Vault

| Field | Value |
|---|---|
| **ADR ID** | `ADR-007` |
| **Date** | `2026-12-30` |
| **Status** | `Accepted` |
| **Deciders** | Kuan-Hsien Wu, Antigravity (Gemini), GPT 6.2 |

---

## Context
As Purrfolio expanded from a single-audience portfolio chatbot into an agentic Personal Knowledge Management (PKM) platform with web access (Firecrawl), voice Call Mode, and multi-tool editing, two structural risks emerged:
1. **Shared assistant surface & prompt-injection exposure:** Visitors (`Ask`) and the authenticated owner (`Co-Work`) previously shared UI state and history helpers, while tool filtering and phrase screening were scattered across request handlers. Any exposed public assistant or external web page must never gain owner editing privileges, draft visibility, or shell execution.
2. **Ad-hoc Markdown scanning & non-atomic edits:** Scanning `src/content/` on every search, backlink lookup, or resurfacing query slowed down as the archive grew beyond 80 pages. Grouping Sparks into a new note previously risked archiving Sparks before the target Markdown entry was safely persisted, and owners lacked a single view of staged source edits, per-file reverts, and an append-only audit trail.

## Options Considered
1. **Option A — Keep prompt-only guardrails & in-memory file scans:**
   - *Pros:* Zero extra files or SQLite dependency.
   - *Cons:* Fragile under prompt injection or model drift; no SQL-level enforcement of `visibility = 'public'`; slow CJK/bilingual search; non-atomic Spark archiving.
2. **Option B — Server-Enforced Policy Engine (`agent_policy.py`) + Local SQLite FTS5 Vault (`vault_index.py`) (Chosen):**
   - Separate Visitor Ask (`POST /api/chat`) from Owner Co-Work (`POST /api/edit/agent-cowork`) with isolated browser histories (`src/lib/agentHistory.ts`), build-time draft stripping (`src/lib/publication.js`), and a single policy gate (`agent_policy.py` backed by `.agent_security.json`) enforcing per-tool blocks, prompt-injection screening (`standard` / `strict`), zero shell tools, and fail-closed validation.
   - Maintain a local, rebuildable SQLite `FTS5` index (`vault_index.py` → `.vault_index.sqlite`) supporting English tokens and CJK bigrams with strict SQL-level `WHERE visibility = 'public'` isolation, `suggest_wikilinks()`, and `resurface_items()`.
   - Make note creation + Spark archiving atomic via `archiveSparkIds` inside `create_or_update_entry`, append every mutation to `.agent_audit.jsonl`, expose a Pending Publish Queue (`GET /api/edit/pending`, `POST /api/edit/revert`), and publish via staged atomic Astro builds (`run_site_build()`).

## Decision
Adopt **Option B** — server-enforced capability isolation in `agent_policy.py` alongside a local SQLite `FTS5` PKM index in `vault_index.py` and atomic source-edit workflows.

## Consequences & Verification
- **Positive:** Public Ask and MCP remain strictly read-only over published entries (`WHERE visibility = 'public'`) even under adversarial prompts; zero shell execution exists for either audience; Sparks are never lost when a note save fails or is cancelled; owners can inspect, revert individual pending edits, and audit every agent/manual mutation; staged builds preserve the previously live `dist/` on build failure.
- **Trade-offs:** Adds two small local Python modules (`agent_policy.py`, `vault_index.py`) and gitignored runtime files (`.agent_security.json`, `.agent_audit.jsonl`, `.vault_index.sqlite`). Because `.vault_index.sqlite` is derived purely from Git-native Markdown + JSON stores, it can be rebuilt safely at any time.
- **How We Enforce It:** `35/35` Python unit tests across `tests/test_security.py`, `tests/test_agent.py`, `tests/test_viewer_ask.py`, and `tests/test_vault_pkm.py`, plus `scripts/test-publication.mjs`, `tests/browser_agent.py`, `tests/studio_publish.py`, and `tests/release.py`.
