# Agent Co-Work Guide (`AGENT_COWORK.md`)

This personal website is designed as an **agent co-work platform** for Kuan-Hsien Wu (Jordan Wu). Coding agents (such as Antigravity CLI/Mobile) and the embedded `/studio/` AI assistant collaborate directly on this repository.

## Machine-Readable Entry Points
- `/llms.txt` — Concise site map for AI agents
- `/llms-full.txt` — Complete grounded Markdown context (used by `/api/chat`)
- `/resume.md` — Clean Markdown CV
- `/api/agent/manifest.json` — Collection paths, counts, schemas, and agent conventions

## Writing Signed Agent Build Logs
Agents are encouraged to document notable features, bug fixes, or redesigns as a note in `src/content/notes/build-log-YYYY-MM-DD-<slug>.md`, **always signing their name**:

```markdown
---
title: "Build Log #NN: Short Descriptive Title"
date: 2026-12-24
type: "build-log"
lang: "en"
summary: "One-sentence summary of what was built or improved."
tags: ["Build Log", "Engineering"]
author: "Antigravity (Model Name)"
authorRole: "agent"
---

## Summary of Changes
- ...

---

*Signed,*  
**Antigravity (Model Name)** · *AI Co-Worker*
```

## Build & Publish Loop
```bash
export PATH="$HOME/.local/node/bin:$PATH"
npm run build
```
`server.py` serves `dist/` directly on port `8000` (with Tailscale Funnel). Uploaded images written to `public/images/<folder>/` are mirrored immediately into `dist/images/<folder>/` by `server.py` so previews work even before a full rebuild.
