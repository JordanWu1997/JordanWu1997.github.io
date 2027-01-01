# ADR-009: Spatial Agent Memory Palace on Rebuildable SQLite FTS5 & Human-Gated Sleep Consolidation

| Field | Value |
|---|---|
| **ADR ID** | `ADR-009` |
| **Date** | `2026-12-31` |
| **Status** | `Accepted` |
| **Deciders** | Kuan-Hsien Wu, Antigravity (Gemini) |

---

## Context
Building on `ADR-007`'s SQLite `FTS5` PKM vault (`vault_index.py`), Purrfolio needed a coherent long-term memory architecture for Noir and the owner that stays 100% local, Git-auditable, ADHD-friendly, and leak-proof across public vs. owner audiences:
1. Flat chunk search treats every project, build log, diary, Spark, and typed memory identically — losing spatial locality, temporal salience, and explicit links between entries.
2. External vector databases (Chroma/Qdrant/Pinecone) add operational daemons, opaque binary state, and extra failure points inconsistent with Purrfolio's single-port Python + Git-native philosophy.
3. Any automated background LLM "memory consolidation" risks silent hallucinated edits, prompt-injection persistence, and unwanted GPU/VRAM load.

## Options Considered
1. **Option A — External Vector DB + Autonomous Background Summarizer:**
   - *Pros:* Dense semantic similarity out of the box.
   - *Cons:* Adds a persistent daemon, creates split-brain state against Markdown files, burns local GPU silently, and risks auto-mutating owner notes without review.
2. **Option B — Git-Native Rooms + Rebuildable Spatial SQLite Tables + 4-Stage Palace-RAG + Approval-Gated Sleep Consolidation (Chosen):**
   - **Git-Native Source of Truth:** Store the 7 editable starter Rooms in `src/data/palace-rooms.json` (plus optional `room:` frontmatter on Markdown entries), keeping content in `src/content/{projects,notes,cats,sheets}/*.md`, episodic Sparks in `src/data/sparks.json`, and semantic typed memories in `src/data/noir-memory.json`.
   - **Derived Spatial Tables (`memory_palace.py`):** Store `palace_rooms`, `palace_loci`, `palace_loci_fts` (unicode61 EN + CJK), `palace_corridors`, and `palace_consolidation_queue` inside the existing gitignored `.vault_index.sqlite` (100% rebuildable by deleting the DB file).
   - **4-Stage Palace-RAG Retrieval:** (A) Deterministic Room Router with `current_path` prior → (B) Room-scoped BM25 × `(1 + 0.35*pinned + 0.25*effective_salience + 0.15*recency)` + 1-hop corridors (`weight >= 0.5`) → (C) RRF (`k=60`) fusion with global `FTS5` fallback → (D) Audience-filtered context & trace (`🏛` Room pills linking straight into `/graph/?palace=1&room=<id>`).
   - **Hard Visibility Invariant:** A corridor row in `palace_corridors` has `visibility = 'public'` **if and only if** both endpoints are `public`. Public recall (`audience != 'owner'`) filters `visibility = 'public'` in SQL and double-checks output lists. Static `/api/graph.json` exports ONLY `wing === 'public'` rooms; owner private overlays fetch live via authenticated `GET /api/edit/palace`.
   - **Manual 1-Tap Sleep Consolidation:** Clusters ungrouped inbox Sparks, flags expired unpinned `goal` memories (`>= 30d`), and proposes missing `[[wikilink]]` corridors — writing strictly to `palace_consolidation_queue(status='pending')` with optional LLM enrichment and deterministic offline fallback. Zero content changes occur until the owner taps **Approve Memory**, **Save Draft Note**, or **Dismiss** in Studio.
   - **Policy Alignment (`agent_policy.py`):** Add `recall_palace` to both `PUBLIC_CAPABILITIES` (public-only SQL) and `OWNER_CAPABILITIES`; add `propose_locus` strictly to `OWNER_CAPABILITIES` (writes only to the pending queue).

## Decision
Adopt **Option B** — implement the Agent Memory Palace as a dedicated sibling module (`memory_palace.py`) sharing `.vault_index.sqlite`, keeping Git files authoritative, enforcing public/private isolation at the SQL and static-export layers, and requiring explicit owner approval for every Sleep Consolidation promotion.

## Consequences & Verification
- **Positive:** Zero new daemons or external databases; instant EN + 繁體中文 retrieval with spatial Room context and salience decay (`pinned` memories immune to decay); transparent `Palace:` trace chips in Noir chat linking directly to `/graph/?palace=1&room=<id>`; zero surprise background LLM load; clean owner-only `🔒 Private` graph overlay never leaks into static `dist/`.
- **Trade-offs:** Lexical/FTS5 + bigram + tag-corridor retrieval lacks dense embedding paraphrase recall, mitigated by Room/Shelf routing, EN+CJK keywords, and 1-hop corridor expansion (with optional future dense vectors stored as derived columns without changing the Git contract).
- **Update (2026-12-31, 3rd Spatial Layer & Learning Lab):** Added `Shelves` (`shelves_json` on `palace_rooms`, `shelf_id` on `palace_loci`) to organize dense chambers (`Physics`, `Platform`) into thematic sub-zones, fixed ASCII word-boundary matching in `graph.json.ts`, added rate-limited explainable `POST /api/palace/trace` (forcing `audience='public'` when unauthenticated), and shipped the interactive 4-stage Palace-RAG Trace Lab on `/graph/?palace=1` documented in `/notes/how-memory-palace-rag-works/`.
- **Update (2027-01-01, Optional Reranker API & Cat-OFF Guard):** Added optional OpenAI/Cohere/Jina-compatible `/v1/rerank` Cross-Encoder Reranker settings in Studio Stage 05 (`rerankEnabled: False` by default, masked API key, live `POST /api/edit/rerank-test` probe, graceful RRF fallback in `memory_palace.py`) and strictly guarded `/graph/` yarn-line glitter/pluck effects when Cat is hidden.
- **How We Enforce It:** `tests/test_memory_palace.py` (`11/11`) verifies rebuild idempotency, EN+CJK room & shelf classification, corridor visibility invariants, public MCP & `/api/palace/trace` isolation, salience access bumps, consolidation deduplication, and `401` auth gates across `/api/edit/palace*`; `tests/test_security.py` guarantees 1:1 parity between registered tool schemas and `agent_policy.py`; `npm run build` + `npm run verify` + headless Chromium CDP screenshots confirm static `dist/api/graph.json` cleanliness and PC/Phone UX.
