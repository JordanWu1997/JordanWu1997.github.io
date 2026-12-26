# ADR-004: Dedicated Settings Tab, Modern 2-Tier Composer & Page-Native Element Interaction

| Field | Value |
|---|---|
| **ADR ID** | `ADR-004` |
| **Date** | `2026-12-25` |
| **Status** | `Accepted` |
| **Deciders** | Kuan-Hsien Wu, Antigravity (Gemini) |

---

## Context
As Nyx matured into the unified AI entry point across PC and Phone, three UX friction points remained:
1. **Hidden Settings:** Burying settings behind a small `⚙` icon popover clipped on narrow viewports and forced users to hunt for Cat Name, Care Dock, Size, and Kitty Actions.
2. **Cramped Single-Row Input:** Putting Mic, Language, Textarea, and Send on one narrow row squeezed typing space on phones and left no clear home for attached context or mode toggles.
3. **Disconnected Page Context:** Visitors and editors had to manually copy-paste text or describe which card/diagram/paragraph they wanted Nyx to explain, translate, or edit.

## Options Considered
1. **Option A — Keep Popover + Manual Copy/Paste:** Minor styling tweaks only.
   - *Pros:* Small diff.
   - *Cons:* Still hides Settings, keeps composer cramped, and misses the opportunity to make the website genuinely agent-native.
2. **Option B — Full `⚙ Settings` Tab + Modern 2-Tier Composer + Global Page Interaction Layer (`PageAgentContext.astro`):**
   - Promote Settings to a first-class 4th tab (`✦ Chat | ⌕ Search | ⌘ Links | ⚙ Settings`) synced with the header `⚙ Settings` button.
   - Adopt the familiar Claude/ChatGPT/Gemini 2-tier rounded composer card: removable `📎` attachment strip on top, full-width auto-growing textarea in the middle, and a clean bottom toolbar (`🎯 Pick`, `⚡ AI Edit`, `EN/繁中` on left; Tap/Hold `🎤` + circular `↑ Send` / `■ Stop` on right).
   - Add a zero-friction global `PageAgentContext.astro` layer supporting both **Text Selection floating pills** and **1-tap `🎯 Pick` Element Inspection** (Explain, Translate EN↔繁中, Related, Ask, plus Owner-only `✎ AI Edit` & `⚡ Spark`), auto-tiling Nyx side-by-side on desktop.

## Decision
Adopt **Option B**.

## Consequences & Verification
- **Positive:** Zero learning curve—users immediately recognize the modern chat box, find Settings in one tap, and interact directly with any paragraph, card, image, or diagram on the site.
- **Trade-offs:** Adds one lightweight global client island (`PageAgentContext.astro`) that stays dormant until text selection or `🎯 Pick` activation.
- **How We Enforce It:** Gate 4A (PC) and Gate 4B (Phone) in `scripts/verify-pipeline.mjs` verify `#fa-panel-settings`, `#fa-ctx-strip`, `#fa-pick-el-btn`, `#pa-action-pill`, and Settings tab switching with zero runtime errors.
