---
name: "Kuan-Hsien Wu — Atelier Paper & Observatory Night Design System"
version: "1.0.0"
format: "awesome-design-md"
themes:
  light:
    name: "Atelier Paper"
    bg: "#faf9f5"
    surface: "#f2eee5"
    surface_elevated: "#ece6da"
    card: "#fffefa"
    ink: "#20201e"
    text: "#3e3e39"
    muted: "#67655f"
    line: "#e4dfd6"
    line_strong: "#cfc8bc"
    accent: "#a34e37"
    accent_hover: "#843e2b"
    accent_soft: "#c7775e"
    accent_tint: "#f6ebe6"
    dark_panel: "#23221e"
    dark_panel_ink: "#f5f2eb"
    ok: "#2e7d57"
    ok_tint: "#e8f3ed"
    sheet_paper: "#f7f4ec"
  dark:
    name: "Observatory Night"
    bg: "#141413"
    surface: "#1d1c1a"
    surface_elevated: "#262421"
    card: "#1f1e1b"
    ink: "#f4f1ea"
    text: "#d6d0c4"
    muted: "#9a9488"
    line: "#312f2a"
    line_strong: "#46433c"
    accent: "#e08264"
    accent_hover: "#f0a48b"
    accent_soft: "#c7775e"
    accent_tint: "#2d211d"
    dark_panel: "#0f0f0e"
    dark_panel_ink: "#f4f1ea"
    ok: "#67c296"
    ok_tint: "#182a22"
    sheet_paper: "#ebe5d8"
typography:
  display: "'Newsreader', 'Charter', 'Noto Serif TC', Georgia, serif"
  body: "'Inter', system-ui, -apple-system, 'Noto Sans TC', sans-serif"
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace"
radius:
  sm: "0.6rem"
  md: "0.9rem"
  full: "9999px"
breakpoints:
  sm: "640px"
  md: "768px"
  lg: "1024px"
  xl: "1280px"
---

# DESIGN.md — Kuan-Hsien Wu Agent-First Portfolio & Co-Work Studio

> Canonical visual and interaction specification for humans and AI coding agents. Every page, component, and PR MUST conform to this document and pass `npm run verify`.

---

## 1. Visual Theme & Atmosphere

This platform blends **warm editorial craft** with **calm, high-trust AI engineering**.

- **Atelier Paper (Light Mode):** Warm off-white archival paper (`#faf9f5`) paired with deep charcoal ink (`#20201e`) and kiln terracotta accent (`#a34e37`). Evokes a researcher's notebook and print monograph.
- **Observatory Night (Dark Mode):** Soft obsidian (`#141413`) with warm cream ink (`#f4f1ea`) and luminous apricot-terracotta (`#e08264`). Designed for glare-free late-night reading, coding, and interacting with Nyx (black cat in dark mode, calico in light mode).
- **Emotional Tone:** Quiet confidence, zero neon slop, crisp hierarchy, generous breathing room, and tactile micro-interactions where AI tools feel like a native extension of the page.

---

## 2. Color Palette & Roles

Never hardcode ad-hoc hex colors in templates. Always reference semantic CSS custom properties from `src/styles/global.css`.

| Token | Light (`Atelier Paper`) | Dark (`Observatory Night`) | Semantic Role |
|---|---|---|---|
| `--bg` | `#faf9f5` | `#141413` | Primary page canvas |
| `--surface` | `#f2eee5` | `#1d1c1a` | Recessed panels, filter bars, toolbars |
| `--surface-elevated` | `#ece6da` | `#262421` | Hover fills & secondary chrome |
| `--card` | `#fffefa` | `#1f1e1b` | Primary content cards, inputs, modals |
| `--ink` | `#20201e` | `#f4f1ea` | Headings, active labels, high-emphasis text |
| `--text` | `#3e3e39` | `#d6d0c4` | Standard body copy & descriptions |
| `--muted` | `#67655f` | `#9a9488` | Metadata, timestamps, secondary hints |
| `--line` | `#e4dfd6` | `#312f2a` | Default hairline card/section borders |
| `--line-strong` | `#cfc8bc` | `#46433c` | Interactive control borders & dividers |
| `--accent` | `#a34e37` | `#e08264` | Primary CTA fills, active tabs, links, eyebrows |
| `--accent-tint` | `#f6ebe6` | `#2d211d` | Soft highlight backgrounds & active badges |
| `--ok` / `--ok-tint` | `#2e7d57` / `#e8f3ed` | `#67c296` / `#182a22` | Live online status, verified gates, positive diffs |
| `--dark-panel` | `#23221e` | `#0f0f0e` | Nyx header bar, dark banners, tooltips |
| `.sheet-paper` | `#f7f4ec` | `#ebe5d8` | Warm paper backing for scanned sheet music (never raw `#fff`) |

### Mandatory Contrast Rule
- Whenever `bg-[var(--accent)]` is used as a solid background fill, text MUST pair `text-white dark:text-[#141413]` (already built into `.btn-primary` and `.studio-nav-item.is-active`). White text on dark mode's bright `#e08264` accent is strictly forbidden.

---

## 3. Typography Rules

- **Display & Section Headings (`h1`, `h2`, `.font-serif-editorial`):** `Newsreader` (`Noto Serif TC` for `:lang(zh-Hant)`), weight `400`, tight tracking `-0.025em`.
- **UI, Subheadings & Body (`body`, `h3`, buttons, inputs):** `Inter` (`Noto Sans TC` for `:lang(zh-Hant)`), line-height `1.65` (`1.85` for Traditional Chinese).
- **Technical & Trace Metadata (`.font-mono`):** `JetBrains Mono` for routes, slugs, metrics, verification gates, and code diffs.

### Canonical Type Classes (Use Instead of Ad-Hoc `clamp()`)
| Class | Usage | Spec |
|---|---|---|
| `.eyebrow` | Section kickers above every title | `0.7rem`, `700`, uppercase, `0.11em` tracking, `--accent` |
| `.page-title` | Standard `<h1>` on all sub-pages | `clamp(2.25rem, 5vw, 3.9rem)`, `line-height: 1.04`, `--ink` |
| `.page-lead` | Intro paragraph under `.page-title` | `clamp(0.98rem, 1.4vw, 1.1rem)`, `max-width: 64ch`, `--text` |
| `.section-title` | Standard `<h2>` for major sections | `clamp(1.65rem, 3.2vw, 2.35rem)`, `line-height: 1.12`, `--ink` |

*(Only the Home Hero `<h1>` on `/` may scale larger at `clamp(3rem, 6.4vw, 5.2rem)`.)*

---

## 4. Component Stylings

All reusable primitives MUST live inside `@layer components` in `src/styles/global.css` so Tailwind v4 utility overrides (`hidden`, `px-*`, `min-h-*`) always take precedence.

### Buttons (`.btn`) & Icon Buttons (`.icon-btn`)
- **Primary (`.btn-primary`):** Solid `--accent`, white text in light mode, `#141413` in dark mode, radius `0.6rem`, `min-height: 2.5rem` (`2.2rem` compact).
- **Secondary (`.btn-secondary`):** Transparent fill, `1px solid var(--line-strong)`, `--ink` text, hover `--surface` + `--accent-soft` border.
- **Ghost (`.btn-ghost`):** Borderless, `--text`, hover `--surface`.
- **Square Icon Buttons (`.icon-btn` / `.icon-btn-sm`):** `36×36px` (`2.25rem`) on phone (`< 640px`), `32×32px` (`.icon-btn`) or `28×28px` (`.icon-btn-sm`) on desktop.
- **Icon-First Primary Actions (Cross-Language Clarity):** Toolbar, header utility, and cell controls MUST use clean, uniform SVG icons without redundant text labels, paired with descriptive `title`/`aria-label` tooltips and an on-demand `?` Icon Legend for detailed explanations.
- **Title-Row Scroll vs. In-Page Group Wrap Rule:**
  - **Title-row strips (`.title-row-scroll`):** Navigation bars and top Studio tab strips stay on a single row and scroll horizontally (`flex-nowrap overflow-x-auto no-scrollbar`) so headers never fracture vertically.
  - **In-page groups (`.group-wrap`):** Filter pills, tag groups, and action rows NOT in a title row MUST wrap cleanly (`flex-wrap`) on both phone and desktop so every choice stays visible at a glance.

### Surfaces & Cards
- **`.card`:** `background: var(--card)`, `border: 1px solid var(--line)`, `border-radius: 0.9rem`. Interactive cards add `.card-hover` (`-2px` lift + `--shadow-md` + `--line-strong`).
- **`.surface-panel`:** Recessed secondary block (`background: var(--surface)`, `border: 1px solid var(--line)`, `border-radius: 0.9rem`) for banners, metadata lists, Recruiter Lens, and `/now` blocks.

### Form Controls & Filters (`.field-control`)
- Unified search inputs, `<select>` dropdowns, and single-line text fields share `.field-control`: `min-height: 2.25rem`, `border-radius: 0.6rem`, `border: 1px solid var(--line-strong)`, `background: var(--card)`, `color: var(--ink)`, focus border `--accent`.
- Mobile media rule enforces `font-size: 16px` on inputs/textareas (`max-width: 40rem`) to prevent Safari/Chrome auto-zoom.

### Pills & Chips
- **`.pill-filter`:** Interactive filter/tab capsule (`rounded-full`, active state flips to `--ink` fill + `--bg` text).
- **`.chip`:** Non-interactive or compact metadata tag (`rounded-full`, `--surface` fill, `0.72rem`).

### AI Workspace Components
- **2-Tier Composer Card (`FloatingAgent.astro`):** Single unified `rounded-2xl` container (`--card` fill, `--line-strong` border, focus-within `--accent`), optional `📎` context strip at top, edge-to-edge auto-growing textarea in middle, action toolbar at bottom (`🎯 Pick`, `⚡ AI Edit`, `EN/繁中` left; tap/hold `🎤`, circular `↑ Send` / `■ Stop` right).
- **Settings Page (`#fa-panel-settings`):** Dedicated 4th top-level tab—never a cramped floating header popover.
- **Page Interaction Pill (`PageAgentContext.astro`):** Floating `rounded-2xl` contextual toolbar on text selection or `🎯 Pick` click.

---

## 5. Layout Principles

- **Container:** `.container-editorial` (`width: min(100% - 2.5rem, 74rem)`, `calc(100% - 2rem)` on mobile).
- **Page Header Rhythm:** Every sub-page starts with `<section class="container-editorial page-hero">` (`pt-12 sm:pt-14 pb-8`) so navigating between `Work`, `Notes`, `Collections`, `Graph`, `System`, `About`, and `Contact` feels spatially anchored with zero vertical jump.
- **Readable Measure:** Editorial prose maxes at `64–68ch` (`max-w-4xl` or `max-w-5xl` for rich multi-column pages).
- **Grid Gaps:** `gap-4` (`1rem`) for dense telemetry/bento grids; `gap-5` (`1.25rem`) for primary card grids; `space-y-3` / `space-y-4` for vertical lists.

---

## 6. Depth, Elevation & Z-Index Registry

Elevation uses subtle hairline borders first and restrained warm shadows only on hover or floating layers:
- `--shadow-sm`: Subtle controls & inline pills
- `--shadow-md`: Hovered `.card-hover`, Care Dock, login card
- `--shadow-lg`: Modals, Nyx AI Hub window, Page Agent Action Pill

| Layer | Z-Index | Element |
|---|---|---|
| Sticky Site Header | `z-30` | `<header class="site-header">` |
| Standard Modals & Studio Autocomplete | `z-50` | `#quick-spark-modal`, `#agent-view-modal`, Studio modals |
| Cat Care Dock | `z-[9980]` | `#fa-care-station` |
| Paw Print Trail | `z-[9985]` | `#fa-paw-trail` |
| Nyx AI Hub Window | `z-[9990]` | `#fa-window` |
| Page Element Highlight Frame | `z-[9994]` | `#pa-highlight-box` |
| Active Pick / Laser Banner | `z-[9995–9996]` | `#fa-laser-banner`, `#pa-pick-banner` |
| Page Element Action Pill | `z-[9997]` | `#pa-action-pill` |
| Roaming Kitty Launcher | `z-[9999]` | `#fa-launcher` |

---

## 7. Do's and Don'ts (Hard Guardrails)

### Do
- Put all custom CSS component classes inside `@layer components` in `src/styles/global.css`.
- Use `.page-hero`, `.page-title`, `.page-lead`, `.surface-panel`, `.card`, and `.field-control` consistently on every page.
- Pair `bg-[var(--accent)]` with `text-white dark:text-[#141413]`.
- Keep all destructive AI actions behind `server.py`'s `approval_required` + unified diff review card.
- Verify both **Track A (PC `1280×800`)** and **Track B (Phone `390×844`)** via `npm run verify` and `npm run test:visual`.

### Don't
- **Never** add unlayered `.btn` / `.card` / `.chip` display rules outside `@layer components` (breaks Tailwind v4 `hidden`).
- **Never** use raw `bg-white` on content cards or sheet thumbnails (use `bg-[var(--card)]` or `.sheet-paper`).
- **Never** invent random one-off `pt-10` / `pt-16` / `clamp(...)` hero scales on sub-pages.
- **Never** hide primary workspace settings inside small clipping popovers.
- **Never** use generic neon purple gradients or flashy SaaS glassmorphism that clashes with Atelier Paper.

---

## 8. Responsive Behavior (Dual-Track PC + Phone)

### Track A — Desktop / PC (`≥ 1024px`)
- Header shows full horizontal nav (`8` balanced links) + `✦ Nyx AI ⌘K` + `MD` + Theme toggle.
- Nyx defaults to **Big Cat Head Mode = ON**, **Care Dock = ON**, and supports 4 layouts (`Float`, `Overlay`, `Tile` pushing `body.nyx-tiled`, `Full`).
- Page Element Picker auto-opens Nyx in **Tile** mode for side-by-side reading.
- Enter sends in chat; `Shift+Enter` inserts a newline.

### Track B — Mobile / Phone (`< 640px`, tested at `390×844`)
- `<meta name="viewport">` enforces `interactive-widget=resizes-content`; Android Chrome/Brave pins `#fa-window` to `inset: 0` (`0px` keyboard gap); iOS Safari tracks `visualViewport`.
- Nyx defaults to **Compact Mode**, **Care Dock = OFF**, trims secondary onboarding prose, hides `#fa-docked-stage` and safe-area bottom gap when the virtual keyboard opens.
- Studio uses equal `grid-cols-4` thumb tabs and a mobile `Entries List | Active Editor` switcher.
- Touch targets maintain `min-height: 40–44px`; Return (`↵`) inserts a newline while the circular `↑ Send` button submits.

---

## 9. Agent Prompt Guide (Quick Reference)

When an AI agent builds or updates UI on this repository, inject this contract:

> Follow `DESIGN.md` strictly. Use semantic tokens (`--bg`, `--surface`, `--card`, `--ink`, `--text`, `--muted`, `--line`, `--line-strong`, `--accent`, `--accent-tint`, `--ok`) in both Atelier Paper (light) and Observatory Night (dark). Always pair `bg-[var(--accent)]` with `text-white dark:text-[#141413]`. Use `.page-hero`, `.page-title`, `.page-lead`, `.card`, `.surface-panel`, `.field-control`, `.btn`, `.pill-filter`, and `.chip` (all defined inside `@layer components`). Never use raw `bg-white` on cards (use `.sheet-paper` for scanned music sheets). Design for both PC (`1280×800`) and Phone (`390×844`, `interactive-widget=resizes-content`), then run `npm run verify` and `npm run test:visual`.
