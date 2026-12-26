# ADR-003: Mobile Virtual-Keyboard Viewport Contract & Tailwind v4 Layering

| Field | Value |
|---|---|
| **ADR ID** | `ADR-003` |
| **Date** | `2026-12-25` |
| **Status** | `Accepted` |
| **Deciders** | Kuan-Hsien Wu, Antigravity (Gemini) |

---

## Context
Two subtle production UI bugs surfaced during phone and desktop testing:
1. Unlayered component rules (`.btn { display: inline-flex; }`) in `src/styles/global.css` overrode Tailwind CSS v4 `@layer utilities` (`hidden`, `px-*`, `min-h-*`), exposing hidden buttons (`#fa-stop`, owner buttons) on mobile and desktop.
2. On Android Brave/Chrome, manually overriding `#fa-window` height with `visualViewport.height` while `<meta name="viewport">` used default `resizes-visual` caused a ~90px gap between the chat composer and the Android software keyboard.
3. Top-level helper execution (`applyCareDockUI()`) referencing a `let` variable declared later in the file caused a Temporal Dead Zone `ReferenceError` that broke Nyx initialization.

## Options Considered
1. **Option A — Ad-hoc `!important` patches & browser-specific pixel offsets:** Patch individual classes and add hardcoded keyboard offsets.
   - *Pros:* Quick one-off hack.
   - *Cons:* Fragile across devices, Android toolbars, and future Tailwind classes.
2. **Option B — Standards-Based CSS Layers + `interactive-widget=resizes-content` + Automated Runtime Gate:**
   - Wrap all custom primitives (`.btn`, `.card`, `.chip`, `.pill-filter`, `.studio-nav-item`) inside `@layer components`.
   - Set `<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content" />` and pin `#fa-window` to `inset: 0` whenever the browser natively resizes the layout viewport (Android Chrome/Brave/Edge), falling back to `visualViewport` geometry only on iOS Safari.
   - Add automated CSS-layer and PC/Android/iOS runtime VM smoke tests to `scripts/verify-pipeline.mjs`.

## Decision
Adopt **Option B** as a permanent platform invariant.

## Consequences & Verification
- **Positive:** Zero-pixel gap above Android keyboards, clean iOS keyboard handling, predictable Tailwind utility precedence site-wide, and automated regression detection before release.
- **How We Enforce It:** Gate 3 (CSS `@layer components < @layer utilities` check) and Gate 4 (VM execution of compiled `FloatingAgent.*.js` on Desktop, Android, and iOS viewport profiles) in `scripts/verify-pipeline.mjs`.
