# ADR-008: Standalone HTTYC Companion Extraction, Dual 2.5D/3D Renderers & 60fps Zero-Reflow Runtime

| Field | Value |
|---|---|
| **ADR ID** | `ADR-008` |
| **Date** | `2026-12-30` |
| **Status** | `Accepted` |
| **Deciders** | Kuan-Hsien Wu, Antigravity (Gemini) |

---

## Context
Noir's autonomous 2.5D kitty simulator originally lived directly inside Purrfolio's AI chatbot (`FloatingAgent.astro`), mixing companion physics, world toys, and care controls with AI chat & CRUD workflows. Meanwhile:
1. We wanted to evolve the cat into an independent, reusable companion project (**HTTYC — How To Train Your Cat**) with a clean `apiVersion = 1` embed contract, pluggable world objects, volumetric 2.5D + optional Three.js 3D rendering, real `meow.mp3` audio, Behavior Test Loop, Kitty Talkback, and a coat color decoupled from website Light/Dark mode.
2. All website-mutating LLM actions had to remain strictly inside Purrfolio, while an optional (disabled-by-default) read-only `/v1/*` OpenAI-compatible gateway lets standalone HTTYC talk to Purrfolio's local LLM when opted in.
3. Profiling revealed per-frame `getBoundingClientRect()` calls inside `rAF` and overly broad `main button` surface scans causing frame drops on pages with many buttons.

## Options Considered
1. **Option A — Keep Noir embedded inside `FloatingAgent.astro` and add Three.js directly to the main bundle:**
   - *Pros:* Fewer build scripts.
   - *Cons:* Bloats every Purrfolio page with ~500 KB Three.js, keeps chatbot and companion UI tightly entangled, and prevents reuse outside Purrfolio.
2. **Option B — Extract Standalone HTTYC SDK (`apiVersion = 1`) + Dedicated `/kitty/` Page + Lazy `httyc/3d` + Zero-Reflow Optimization (Chosen):**
   - Extract the entire physics engine, 58 anatomically audited behaviors, pluggable `#httyc-objects-layer`, `PlaygroundArena`, and `ConfigPanel` into the independent `JordanWu1997/HTTYC` repo and sync compiled bundles via `npm run sync:httyc` (`src/vendor/httyc/` + `public/sounds/httyc/`).
   - Strip embedded cat UI from `FloatingAgent.astro` and mount HTTYC cleanly on a dedicated `/kitty/` page.
   - Keep core `httyc.es.js` zero-dependency (volumetric 2.5D SVG + depth parallax) and lazy-load `httyc-3d.es.js` (Three.js WebGL 3D cat) only when toggled in `/kitty/`.
   - Decouple Cat Coat (`calico` | `obsidian` via `[data-httyc-coat]`) from website `html.dark`, add `🧪 Test Loop` mode, Kitty Talkback textbox, extensible `meow.mp3` audio (`SoundAndTactile.registerSound` + `playSpec`), and an OOP `CatAction` + `ActionRegistry` LINE-Sticker Studio (per-action sound/text/keywords/duration/auto-roam tuning, pose cloning, and JSON Sticker Pack export/import).
   - Eliminate per-frame reflows via resize-cached floor clearance, scoped `EnvironmentScanner`, dirty-checked GPU transform/CSS variable writes, and 30Hz secondary procedural motion.

## Decision
Adopt **Option B** — separate Purrfolio and HTTYC cleanly across a versioned `apiVersion = 1` boundary with optional lazy-loaded 3D rendering and zero-reflow 60fps performance discipline.

## Consequences & Verification
- **Positive:** Chatbot UI stays uncluttered and website CRUD stays 100% inside Purrfolio; HTTYC ships independently on GitHub (`JordanWu1997/HTTYC`) with 58 verified 2.5D GIFs + 6 consistent light-backdrop 3D GIFs; Coat switching works independently of site Light/Dark mode; Test Loop and Talkback make testing every behavior effortless; 60fps roaming runs with zero forced synchronous layouts per frame.
- **Trade-offs:** Requires running `npm run sync:httyc` in Purrfolio after updating HTTYC (automated in `scripts/sync-httyc.mjs`).
- **How We Enforce It:** HTTYC Node unit tests (`npm test`), Purrfolio `52/52` Python unit tests (including `/v1/*` gateway tests), Astro + Pagefind build, 6-gate `npm run verify`, `test:pc`, `test:phone`, `test-publication.mjs`, and live headless Chromium verification of `/kitty/` in both 2.5D and WebGL 3D modes.
