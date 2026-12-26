# ADR-002: Private Tailscale LLM Proxy & Server-Enforced Deletion Approval

| Field | Value |
|---|---|
| **ADR ID** | `ADR-002` |
| **Date** | `2026-12-24` |
| **Status** | `Accepted` |
| **Deciders** | Kuan-Hsien Wu, Antigravity (Gemini) |

---

## Context
The site owner runs a private OpenAI-compatible LLM server over Tailscale (`100.78.147.70:18080/v1`) and wants full natural-language CRUD over site content (notes, projects, sparks, media) while guaranteeing that **no AI hallucination or prompt injection can ever silently delete content**.

## Options Considered
1. **Option A — Prompt-Only Safety ("Please ask before deleting"):** Rely on system prompt instructions to prevent deletions.
   - *Pros:* Simple to code.
   - *Cons:* Unreliable against model mistakes or prompt injection.
2. **Option B — Server-Side Proxy + Hard-Enforced Approval Queue (`server.py`):** All LLM calls flow through `server.py`. Destructive tool calls never execute directly; `server.py` suspends them into an in-memory approval queue and emits an `approval_required` SSE event requiring an authenticated `POST /api/edit/agent-approve`.
   - *Pros:* Cryptographic/code-level guarantee; private Tailscale LLM endpoint is never exposed directly to browsers; graceful offline fallback to Pagefind search.
   - *Cons:* Requires an extra click from the owner before any deletion executes (desirable by design).

## Decision
Adopt **Option B**: Proxy all LLM traffic through `server.py` and enforce destructive-action approval in server code, never just in prompts.

## Consequences & Verification
- **Positive:** Safe autonomous co-working on live site files; zero accidental data loss.
- **Trade-offs:** Pending approval tokens are session-scoped and expire on server restart.
- **How We Enforce It:** Gate 5 in `scripts/verify-pipeline.mjs` verifies unauthenticated `401` on `/api/edit/*` and validates the presence of the `approval_required` + `/api/edit/agent-approve` enforcement gate in `server.py`.
