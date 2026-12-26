# ADR-001: Static Astro SSG + Single-Port Python Sidecar Server

| Field | Value |
|---|---|
| **ADR ID** | `ADR-001` |
| **Date** | `2026-12-23` |
| **Status** | `Accepted` |
| **Deciders** | Kuan-Hsien Wu, Antigravity (Gemini) |

---

## Context
The portfolio must be fast, SEO/agent-friendly, zero-database, and exposed via Tailscale Funnel (which forwards a single HTTPS port). At the same time, it needs dynamic owner-authenticated Studio editing, instant Sparks capture, media uploads, and SSE streaming to a private Tailscale LLM.

## Options Considered
1. **Option A — Static Astro SSG + Single-Port Python Sidecar (`server.py`):** Pre-render all public pages & Pagefind index into `dist/`, serve `dist/` and `/api/*` from one lightweight standard-library Python server on `127.0.0.1:8000`.
   - *Pros:* Sub-second static page loads, zero database ops, works cleanly behind Tailscale Funnel's single port, Git-friendly Markdown files, instant rebuild-on-publish.
   - *Cons:* Publishing Markdown edits requires a ~5s `npm run build` step (mitigated by zero-rebuild JSON endpoints for Sparks and Hero Slideshow).
2. **Option B — Full SSR Node/Next.js + Postgres:** Dynamic rendering for every request with a managed database.
   - *Pros:* Instant writes without static rebuild.
   - *Cons:* Heavier runtime footprint, harder to keep content plain-text/Git-native, unnecessary complexity for a personal site.

## Decision
Adopt **Option A**: Astro 5 Static Site Generation (`dist/`) + Pagefind offline search + single-port `server.py` sidecar for `/api/*`.

## Consequences & Verification
- **Positive:** Public site stays blazing fast and resilient even if the remote GPU LLM is offline; every piece of content lives cleanly as version-controlled Markdown/JSON.
- **Trade-offs:** Content changes trigger an on-demand build via Studio or Nyx Co-Work.
- **How We Enforce It:** Gate 2 & Gate 5 in `scripts/verify-pipeline.mjs` verify static build + Pagefind + live `server.py` serving `dist/`.
