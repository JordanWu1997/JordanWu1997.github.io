# ADR-005: Agent Observability Traces, Public Read-Only MCP Endpoint, Unified Diffs & Multimodal Auto-Fill

| Field | Value |
|---|---|
| **ADR ID** | `ADR-005` |
| **Date** | `2026-12-25` |
| **Status** | `Accepted` |
| **Deciders** | Kuan-Hsien Wu, Antigravity (Gemini) |

---

## Context
To demonstrate production Applied AI & Agentic Systems engineering on a live personal platform—and make daily co-working safer and faster—we need observability into LLM responses, external agent-to-agent interoperability (MCP), transparent diff review for mutations/deletions, live eval benchmarks, and multimodal assistance for photo/sheet uploads.

## Options Considered
1. **Option A — External SaaS Telemetry & Separate MCP Microservice:** Add Langfuse, a separate Node MCP server, and cloud Vision APIs.
   - *Pros:* Off-the-shelf UIs.
   - *Cons:* Breaks single-port Tailscale Funnel simplicity, leaks private data to third-party APIs, adds operational cost.
2. **Option B — Native Sidecar Capabilities inside `server.py` + Static Discovery (`ADR-001` Extension):**
   - Emit structured `trace` and `diff` events directly in SSE streams (`/api/chat`, `/api/edit/agent-cowork`).
   - Host a zero-dependency read-only JSON-RPC 2.0 MCP server at `POST /api/mcp` plus static OpenAPI/tool schema at `/api/agent/tools.json`.
   - Host a curated 5-prompt Eval Suite at `/api/agent/evals` + `/api/agent/evals/run` persisting metrics to `docs/logs/latest-eval.json`.
   - Host authenticated `POST /api/edit/vision-suggest` calling the private Tailscale LLM with multimodal content and automatic text fallback.

## Decision
Adopt **Option B**, keeping the entire platform self-contained, privacy-preserving, single-port, and zero-external-SaaS.

## Consequences & Verification
- **Positive:** Recruiters and external AI agents can inspect live traces, run evals, and call MCP tools directly against the portfolio; the owner gets PR-style diffs, proactive digests, voice-to-note drafting, and VLM auto-fill.
- **Trade-offs:** Multimodal quality depends on whether the currently loaded local Tailscale model supports vision inputs (mitigated by automatic text/filename fallback).
- **How We Enforce It:** Gate 6 in `scripts/verify-pipeline.mjs` tests `POST /api/mcp` (`tools/list` + `tools/call`), `GET /api/agent/evals`, `/api/agent/tools.json`, and `401` auth enforcement on `/api/edit/vision-suggest`.
