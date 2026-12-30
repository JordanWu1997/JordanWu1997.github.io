# KITTY_AGENT.md — 2.5D Autonomous Kitty Simulator Engineering Guide (Noir)

> **Modularized into HTTYC (How To Train Your Cat):** Noir's standalone 2.5D simulation core, 4-perspective SVG sprite, CSS animations, toys, Care Station, and optional OpenAI-compatible client now live in the sibling repo **`/home/ubuntu/Desktop/HTTYC`** (`apiVersion = 1`). Purrfolio vendors the built bundle into `src/vendor/httyc/` via `npm run sync:httyc` while keeping all website-mutating LLM actions, RAG, Voice, and Studio controls strictly inside Purrfolio.
>
> **Canonical companion guide to [DESIGN.md](./DESIGN.md)** for designing, simulating, and verifying **Noir** — the autonomous 2.5D feline inhabitant & AI companion living inside Kuan-Hsien Wu's agent-native portfolio.

```yaml
agent_name: Noir
theme_coats:
  dark_mode: "Obsidian Black Cat · Bright Amber-Yellow Eyes (Observatory Night)"
  light_mode: "Warm Calico · Amber-Yellow Eyes (Atelier Paper)"
personality_archetype: "Toothless-inspired — curious, clever, fiercely loyal, playfully mischievous, gently independent"
stack: "Astro 5 + Tailwind v4 + Modular TypeScript (src/lib/kitty/*) + FloatingAgent.astro"
simulation_contract:
  physics_timestep_hz: 60
  gravity_px_s2: 1650        # Strictly downward (+Y)
  terminal_vy_px_s: 1280
  body_mass_kg: 4.2
  ai_decision_hz: 4          # Utility AI & perception run lower-frequency than 60 FPS physics
  zero_external_api: true    # Autonomous cat brain runs 100% locally in-browser (no LLM polling)
```

---

## 0. Core Objectives & Non-Negotiable Rules

Noir is **not** a decorative floating sticker or hardcoded CSS patrol loop. The webpage itself is her physical 2.5D playground.

1. **Physics determines movement outcomes.** Downward gravity (`+1650 px/s²`), velocity, momentum, friction, and solid surface collisions govern every step, jump, slip, and fall.
2. **Zero teleporting or unsupported floating.** Never snap `catY = floorY()` from an elevated ledge; never float across empty space without a physical launch arc or climbing surface. If a platform scrolls away or disappears, Noir naturally enters `airborne` and falls under gravity.
3. **Reachability before jumping.** Before leaping to any platform, solve the exact ballistic trajectory (`solveJumpTrajectory`) and verify ceiling clearance, landing span (`≥ 48px`), and feline jump limits (`maxJumpHeight ≤ 270px`). If unreachable, plan a multi-hop route or abandon the jump.
4. **Motivated feline behavior, not random dice rolls.** Every action emerges from continuous internal needs, personality traits, spatial memory, and limited perception — with cooldowns, hysteresis, and minimum durations. Cats are independent: Noir may sometimes ignore the cursor, pause to inspect a diagram, or stay curled up on a favorite card.
5. **Animations reflect physical state.** Multi-phase jumps always flow `anticipate → crouch → takeoff → airborne → land → recover`. Contact shadows scale and soften with true height above support.
6. **Preserve webpage usability & accessibility.** Never block links, forms, scrolling (`touch-action` safe on mobile), or keyboard focus. Respect `prefers-reduced-motion`, pause on background tabs (`document.hidden`), and keep pause/hide controls accessible in Settings.
7. **Zero continuous LLM calls for cat behavior.** The cat's autonomy runs purely client-side at 0 network cost; the local Tailscale LLM is only invoked when the human explicitly chats or runs Co-Work tools.

---

## 1. Existing Codebase Integration Map

| Integration Point | File | Responsibility |
|---|---|---|
| **Modular Simulator Core** | `src/lib/kitty/` | Pure TypeScript modules (`types.ts`, `PhysicsEngine.ts`, `EnvironmentScanner.ts`, `NavigationSystem.ts`, `NeedsAndPersonality.ts`, plus Phase 2–3 `PerceptionSystem.ts`, `BodyLanguage.ts`) |
| **Companion Runtime & Hub** | `src/components/FloatingAgent.astro` | Mounts SVG sprite, Care Station (`Food/Water/Litter`), Laser Toy, Paw Trail, Settings tab, and drives `requestAnimationFrame` fixed-timestep render loop |
| **Visual Styles & 2.5D CSS** | `src/styles/global.css` | GPU `translate3d` transforms, dynamic contact shadow variables (`--shadow-scale`, `--shadow-opacity`), depth layering, posture poses & reduced-motion guard |
| **Graph Yarn Bridge** | `src/components/KnowledgeGraph.astro` | Exposes `window.__kgYarn` so Noir can bat nodes & twang edges physically from nearby ledges/floor |
| **Dual-Track SOP Gates** | `scripts/verify-pipeline.mjs` | Verifies zero TDZ/runtime errors on PC (`1280×800`) and Phone (`390×844` Android + iOS) before every release |

---

## 2. 2.5D World Coordinate & Depth Model

- **Axes:**
  - `x`: Horizontal viewport position (`px`, left → right).
  - `y`: Vertical viewport position (`px`, top → bottom; **gravity is strictly `+y`**).
  - `z`: Visual depth layer (`-1` behind peekable image/card frame, `0` standard foreground plane, `+1` close foreground / clinging / foreground leap).
- **Contact Shadows & Height Feedback:**
  - Compute `heightAboveSupport = Math.max(0, groundBelowY - bodyBottomY)`.
  - Drive CSS custom properties on `#fa-launcher`:
    - `--shadow-scale`: `clamp(0.32, 1 - heightAboveSupport / 360, 1)`
    - `--shadow-opacity`: `clamp(0.05, 0.28 * (1 - heightAboveSupport / 320), 0.28)`
    - `--shadow-y`: offset smoothly beneath the cat when close to a surface, fading cleanly mid-flight.
- **Occlusion & Depth Sorting:**
  - Standard roaming sits at `z-index: 24` — above regular page flow and sticky subsection bars (`z-20`), while cleanly **below** `.site-header` (`z-30`), mobile bottom docks (`z-30`), inline edit banner (`z-30`), phone keyboard bars (`z-40`), and modals (`z-50`).
  - While dragged (`cat-lifted`) or clinging to cursor (`cat-cling`), Noir elevates temporarily to `z-index: 9992`.
  - During `peek_hide` behind an opaque card, Studio cell, image, or button, Noir drops to `z-index: 12` (`cat-behind-surface`) and promotes that single opaque element to `.cat-occluder-front` (`z-index: 18`) so the real DOM edge naturally occludes her body while ears, eyes, and tail stay peeking and clickable. Promotion clears immediately on drag, behavior exit, scroll-away, or clicking inside the promoted element.

---

## 3. Physics Engine Specification (`src/lib/kitty/PhysicsEngine.ts`)

| Constant | Value | Purpose |
|---|---|---|
| `FIXED_DT` | `1 / 60` s (`16.667 ms`) | Deterministic physics step; frame delta clamped to `≤ 0.05 s` with render alpha interpolation |
| `GRAVITY` | `+1650 px/s²` | Natural crisp feline fall & jump arc |
| `TERMINAL_VY` | `1280 px/s` | Prevents tunneling on tall drops |
| `MASS` | `4.2 kg` | Scales impulse & drag calculations |
| `GROUND_ACCEL` | `980 px/s²` | Smooth speed ramp — never instant snaps |
| `GROUND_FRICTION` | `11.5 s⁻¹` | Natural braking & sliding recovery on turns |
| `AIR_DRAG` | `0.45 s⁻¹` | Subtle horizontal damping while airborne |
| `MAX_JUMP_HEIGHT` | `270 px` | Max realistic single vertical leap |
| `MAX_JUMP_VX` | `430 px/s` | Max horizontal launch velocity |

### Collision & Jump Guarantees
- **Swept Top-Surface Landing:** Whenever `vy >= 0`, test every valid solid `PlaygroundSurface` for `prevBottom <= surface.top + 10 && nextBottom >= surface.top` with horizontal foot overlap. Land on the highest crossed surface (never phase through solid cards!).
- **Support Validation & Edge Detection:** Every tick while grounded on `supportId`, verify the support still exists and Noir's center sits within `[surface.left, surface.right]`. Stepping past the edge smoothly detaches support so gravity pulls her down naturally.
- **Multi-Phase Jump Cycle:** `anticipate` (head locks onto target, ears forward) → `crouch` (coil compression `0.26–0.42s`) → `takeoff` (apply solved `(vx, vy)` impulse) → `airborne` (parabolic arc + pitch tilt + righting-reflex flip on drops `> 125px`) → `land` (squash impact + friction brake) → `recover`.

---

## 4. Webpage as a Playground (`src/lib/kitty/EnvironmentScanner.ts`)

DOM geometry is cached and refreshed via `ResizeObserver`, `MutationObserver`, and debounced `scroll`/`resize` listeners (never queried inside the 60 FPS loop).

| Surface Kind | Matched Selectors / Semantics | Interaction |
|---|---|---|
| `platform` | `.site-header`, `.card`, `article`, `.surface-panel`, `#studio-workspace-bar`, `#studio-content-sticky-bar`, `main hr`, `main .border-b/.border-t/.border-y`, `main pre`, buttons/pills (`width ≥ 38px` phone / `44px` PC) | Walk, trot, balance, jump up/down & sideways across lines and controls |
| `resting_spot` | Wide flat `.card`, `#studio-cells > .card`, hero panels, `.surface-panel` (`width ≥ 140px`, `height ≥ 120px`) | Nap, loaf, groom, knead (prefers warm sunlit cards in Atelier Paper mode!) |
| `poi` | `img`, `figure`, `h1`, `h2`, `h3`, `blockquote`, newly mutated elements | Turn head to inspect, sniff, shy peek behind opaque edge |
| `hideable` | Opaque cards, cells, images, and buttons (`alpha ≥ 0.85`, `≥ 52×28px`) | True real-DOM top-edge or side-edge peek behind `.cat-occluder-front` |
| *(ignored)* | `#floating-agent-root`, `display:none`, `opacity:0`, tiny `< 38px` phone / `< 44px` PC | Filtered out to prevent ghost collisions |

---

## 5. Internal Needs, Personality, Utility AI & Memory (`src/lib/kitty/NeedsAndPersonality.ts`)

### Continuous Internal Needs (`0–100`)
- `energy`, `hunger`, `thirst`, `curiosity`, `playfulness`, `boredom`, `comfort`, `stress`, `trust`, `affection`
- Synced directly with the optional Care Station (`Food` ↔ `hunger`, `Water` ↔ `thirst`, `Litter` ↔ `comfort/stress`).

### Persistent Noir Personality Traits (`0–1`)
```json
{
  "curiosity": 0.82,
  "courage": 0.72,
  "sociability": 0.65,
  "independence": 0.68,
  "playfulness": 0.78,
  "laziness": 0.42,
  "mischievousness": 0.74,
  "sensitivity": 0.50
}
```
- **Utility AI + Hysteresis:** Each candidate action computes a continuous utility score from needs × personality × available surfaces, penalized by recent cooldowns and protected by minimum action durations (`1.5–7.5s`) so Noir never jitters between states.
- **Independent Feline Nature:** Cursor chases and jump-catches check `playfulness`, `energy`, `independence`, and `trust` — Noir will happily ignore the mouse when sleepy, grooming, or absorbed in inspecting a card.
- **Gentle Persistence (`localStorage: noir_sim_memory_v1`):** Stores personality, trust, needs, favorite surface signatures, and pet count. On return after hours/days, elapsed time gently drifts needs within comfortable bounds — **never simulates suffering or punishes the user**.

---

## 6. Phased Track B Implementation Roadmap (All 3 Phases Live ✓)

- **Phase 1 — Real 2.5D Physics Core, DOM Playground & Utility Brain (Live ✓):**
  - `src/lib/kitty/{types,PhysicsEngine,EnvironmentScanner,NavigationSystem,NeedsAndPersonality}.ts`
  - Fixed `1/60s` physics with downward gravity, anti-teleport invariant, friction, momentum, solid multi-platform landing, edge drop-offs, ballistic reachability solver, anticipation/crouch/takeoff/land jump phases, height-scaled 2.5D contact shadow, and utility-scored Needs + Personality + Memory.
- **Phase 2 — Perception FOV, Procedural Body Language & Event Moods (Live ✓):**
  - `src/lib/kitty/{PerceptionSystem,BodyLanguage}.ts`
  - `156°` vision cone + `160px` hearing radius + `14s` short-term spatial memory (turns head toward new DOM mutations, images & code blocks before approaching).
  - Event-driven moods via `noir:event` (curious reading code, focused thinking, proud publish celebration, alert build-error puff, sleepy idle loaf, affectionate petting).
  - Procedural 60 FPS tail counterbalance, subtle breathing, independent ear swivels & affectionate slow-blinks (`◡ ◡`).
- **Phase 3 — Living Environment, Toys, Realistic Feline Behaviors & Resizable Shared Chatbox Arena (Live ✓):**
  - `src/lib/kitty/{LivingEnvironment,InteractiveProps,SoundAndTactile}.ts`
  - **Strict Physics & Real-Cat Realism Audit Enforced:** Eliminated all non-physical/cartoonish actions — zero upside-down pinwheel spins (`tail_chase` turns horizontally on the ground), zero upside-down ear-standing rolls (`belly_trap` / `bunny_kick` stay grounded), zero mid-air cursor levitation (`cling_cursor` removed; upward jumps follow pure downward gravity), zero CSS fake-gravity hops (`crab_walk`, `greebles`, `pounce`, `sneeze`, `startle` use real `PhysicsEngine` impulses), and zero floating magic coins/cups.
  - **Resizable Shared Chatbox Playground (`Original` PC Default / `Compact` Phone Default):** Drag handle resizes Noir's constrained chatbox arena (`88px–320px`, persisted in `localStorage`) and preserves her live position & behavior seamlessly across `Chat`, `Search`, `Links`, and `Settings` tabs.
  - **Interactive Physical Toys:** `🧶 Draggable Yarn Ball`, `📦 Cardboard Box Trap`, `🪶 Spring Feather Wand`, `🌿 Catnip Pinch`, and `🔴 Laser Pointer` — all obeying downward gravity (`+1650 px/s²`).
  - **Tactile Micro-Responses & Opt-In Web Audio Soundscape (Muted by Default):** Petting streak haptics (`navigator.vibrate`), typing-rhythm ear twitches, listening ears during voice dictation, and zero-asset synthesized soft purr/chirp/meow toggleable in Settings.

---

## 7. Verification Contract (Dual-Track SOP)

Every Track B change must pass:
1. `npm run verify` (`6/6` gates PASS — zero console/VM errors, `DESIGN.md` contrast OK, `@layer components < @layer utilities`).
2. `npm run test:pc` (`1/1` PASS — `1280×800`, 4 layouts, Care Dock ON, zero blocking of links/header).
3. `npm run test:phone` (`1/1` PASS — `390×844`, Android 0px keyboard gap, iOS `visualViewport` sync, `touch-action` scroll safety).
4. Physics sanity checks: fixed-timestep gravity strictly `+y`, zero unsupported floating, reachability solver rejects impossible jumps, background tab pauses `rAF`.
