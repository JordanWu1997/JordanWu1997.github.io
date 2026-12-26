# Change Specification — CHG-20261225-03

| Field | Value |
|---|---|
| **Change ID** | `CHG-20261225-03` |
| **Title** | Agent-First Platform v4: Observability Trace, Role-Fit Export, Live Evals, MCP Server, Inline Diffs, Voice-to-Note, Proactive Digest, Vision Auto-Fill & Visual Check |
| **Date** | `2026-12-25` |
| **Owner** | Kuan-Hsien Wu |
| **AI Co-Worker** | Antigravity (Gemini) |
| **Status** | `Verified & Released` |
| **Related ADRs** | `ADR-001`, `ADR-002`, `ADR-004`, `ADR-005` |

---

## 1. Problem Statement & User Goal
Elevate the portfolio from a strong AI-assisted website into a flagship **Agent-First Personal Platform** demonstrating end-to-end Applied AI engineering (RAG observability, live evals, MCP agent-to-agent interoperability, human-in-the-loop diff review, multimodal VLM workflows, and visual regression verification) while improving daily usability for notes, sparks, cats, and music sheets.

## 2. Scope (All 9 Capabilities)
1. **Expandable Agent Trace Inspector:** Latency, TTFT, tok/s, model, retrieved sources, and tool calls on every Nyx reply.
2. **1-Click Exportable Role-Fit Brief:** Download Markdown (`.md`) or print clean PDF from any JD Match reply.
3. **Live Mini Eval Suite on `/engineering/`:** 5 curated benchmark questions + live runner (`GET /api/agent/evals`, `POST /api/agent/evals/run`) with citation score & latency.
4. **Public Read-Only MCP + Tool Schema Server:** `POST /api/mcp` (JSON-RPC 2.0 `initialize`, `tools/list`, `tools/call`) + `/api/agent/tools.json` exposing `search_portfolio`, `get_project`, `get_resume`, `query_knowledge_graph`.
5. **GitHub-Style Inline Diff Previews:** Unified red/green diffs inside Nyx `approval_required` cards and write tool cards.
6. **2-Minute Voice Ramble → Structured Bilingual Note:** 1-tap `✨ Draft Note` from Quick Spark and Nyx Co-Work turning raw dictated transcripts into structured bilingual Markdown with frontmatter and `/graph/` links.
7. **Proactive Weekly Sparks Digest Nudge:** Owner-only gentle whisper banner in Nyx & Studio when `≥ 3` ungrouped sparks exist.
8. **Vision / AI Auto-Captioning & Sheet Metadata (`POST /api/edit/vision-suggest`):** 1-tap `✨ AI Auto-Fill` in Cat Photo Wizard and Music Sheet Wizard (multimodal VLM with graceful text fallback).
9. **Headless Visual Verification Track (`npm run test:visual`):** Automated PC (`1280×800`) + Phone (`390×844`) visual check script writing `docs/logs/latest-visual.md` surfaced on `/engineering/`.

## 3. Acceptance Criteria
- [ ] **Functional:** All 9 capabilities work cleanly end-to-end without breaking existing pages or auth gates.
- [ ] **Track A (PC `≥ 1024px`):** Trace drawer, Fit Brief export, Diff card, Studio Vision Auto-Fill, `/engineering/` Live Eval & MCP docs all render cleanly.
- [ ] **Track B (Phone `390×844`):** Trace drawer, Diff cards, Proactive Digest nudge, and Draft Note stay compact with zero horizontal overflow or keyboard gap regression.
- [ ] **Safety & Privacy:** `/api/mcp` and `/api/agent/evals` are strictly read-only on public content; `/api/edit/vision-suggest` requires owner auth (`401` when unauthenticated); deletion approval gate intact.
- [ ] **Pipeline:** `npm run verify`, `npm run test:pc`, `npm run test:phone`, and `npm run test:visual` all PASS.
