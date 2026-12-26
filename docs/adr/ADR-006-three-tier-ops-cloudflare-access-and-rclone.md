# ADR-006: 3-Tier Production Topology — Cloudflare Tunnel + Access Dual-Auth, Leak-Proof GitHub Showcase & Daily rclone Backup

| Field | Value |
|---|---|
| **ADR ID** | `ADR-006` |
| **Date** | `2026-12-26` |
| **Status** | `Accepted` |
| **Deciders** | Kuan-Hsien Wu, Antigravity (Gemini) |

---

## Context
Running Purrfolio as both a public portfolio and a private second brain / media vault creates three competing requirements:
1. **Full-stack dynamic features & unlimited media storage:** Live Tailscale LLM chat, Studio CMS, Notes archive, Cat albums, and Music sheets need a self-hosted backend (`server.py`) without GitHub Pages' 1 GB / 100 MB static limits.
2. **Low-friction, edge-enforced owner authentication:** Relying solely on origin-side TOTP exposes `/studio/` HTML before login and adds mobile friction, while replacing TOTP completely would break offline / `localhost` / Tailscale access.
3. **Resilient public presence & offsite disaster recovery:** Recruiters should still reach Work + Resume 24/7 even if the home host reboots, yet personal notes, photos, and secrets must never leak to public GitHub while still being backed up automatically offsite.

## Options Considered
1. **Option A — Single-Tier GitHub Pages Only:** Static hosting on `github.io`.
   - *Pros:* Free, zero server ops.
   - *Cons:* Loses live Tailscale LLM, Studio CMS, Contact Inbox, local telemetry, and forces personal notes/media into a public git repo with strict size limits.
2. **Option B — 3-Tier Hybrid Architecture (Chosen):**
   - **Tier 1 (Live Full Observatory):** Custom domain (`https://www.jordankhwu.dev`) routed via `cloudflared` Cloudflare Tunnel to `127.0.0.1:8000` (`khw-web.service` under `systemd --user`), protected on `/studio` and `/api/edit` by **Cloudflare Access** with cryptographic RS256 JWKS verification in `server.py` alongside local TOTP fallback (**Dual-Auth**).
   - **Tier 2 (Clean Public GitHub Showcase & 24/7 Static Fallback):** Dedicated leak-proof exporter (`scripts/sync-public-github.sh` + `PUBLIC_SHOWCASE_ONLY=1`) pushing Work + Resume + Engineering Hub ONLY to `JordanWu1997/Purrfolio` and `JordanWu1997/JordanWu1997.github.io` with hard abort checks against private paths and an automatic banner linking to `https://www.jordankhwu.dev`.
   - **Tier 3 (Automated Offsite Google Drive Backup):** Nightly 03:30 `systemd --user` timer (`purrfolio-backup.timer`) running `scripts/backup-gdrive.sh` via `rclone` to maintain a live `mirror/`, 30-day rolling `.tar.gz` `snapshots/`, and optional `rclone crypt` private vault.

## Decision
Adopt **Option B (3-Tier Hybrid Architecture)** with fail-closed Cloudflare Access RS256 JWT verification (`CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`, `CF_ACCESS_ALLOWED_EMAIL`) coexisting with local TOTP sessions in `server.py`.

## Consequences & Verification
- **Positive:** Unauthorized requests to `/studio` and `/api/edit/*` are dropped at Cloudflare's edge (`HTTP 302`) before reaching the host; authenticated owners sign in once with zero double-login across Studio, Inline Editor, and Noir `AI Edit`; public GitHub stays `< 15 MB` with zero personal data leaks; full bare-metal disaster recovery takes < 15 minutes from Google Drive.
- **Trade-offs:** Requires maintaining `.env` secrets locally (or in `gdrive-crypt:`) and swapping in a personal Google Cloud `client_id` before rclone retires its shared ID in April 2027.
- **How We Enforce It:** 11 cryptographic RS256 JWT unit tests in `server.py` (rejecting wrong email/AUD/issuer, expired/future tokens, tampered payloads, `alg=none`), hard leak assertions in `scripts/sync-public-github.sh`, and live `HTTP 302` / `HTTP 200` route verification across `www.jordankhwu.dev` and `jordanwu1997.github.io`.
