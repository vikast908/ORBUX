# OrbUX — Plan & Specification

> An open-source collection of **AI / agent loaders** — from lightweight CSS spinners to GPU-accelerated WebGL orbs — unified by a single, framework-agnostic component contract and a **state-driven agent model**. The goal: be *the* medium for AI loading/thinking/streaming visuals.

**Status:** v0.1 — foundation + 22 loaders shipped & verified · **Date:** 2026-07-04 · **License:** MIT

> 📌 For a session-to-session handoff (what works, what's next), see [`RESUME.md`](./RESUME.md).

---

## 0. Implementation status (updated 2026-07-04)

**Built and validated (registry, typecheck, lint, and production build):**

- ✅ Monorepo scaffold — pnpm workspaces + Turborepo + Biome + TypeScript, MIT license, git on `main`.
- ✅ `@orbux/core` — agent state model, `OrbuxElement` base (reactive props, a11y, reduced-motion,
  offscreen auto-pause, rAF loop), theming tokens, motion helpers. **Plus two tier base classes:**
  `Canvas2DElement` (canvas + DPR + resize + loop) and `ShaderElement` (full-screen fragment-shader
  boilerplate with auto `uRes`/`uTime`/`uProgress` uniforms + CSS fallback).
- ✅ **22 loaders**, all dependency-free, all reacting to the 7 states, all themeable:
  - CSS/SVG (11): Pulse Dots, Orbit Ring, Wave Bars, Shimmer Lines, Arc Spinner (progress), Radar
    Ping, Morph Blob, Typing Caret, Dot Grid, Comet Track, Breathing Ring
  - Canvas 2D (5): Particle Swarm, Neural Nodes, Ripple Field, Flow Field, Waveform Scope
  - WebGL (6): Pulse Orb, Aurora Orb, Liquid Metal, Plasma Field, Gradient Blob, Energy Core
- ✅ Registry — `meta.json` schema + `build-registry.mjs` (validates + inlines source into
  `registry.json`), `new-loader.mjs` scaffolder.
- ✅ Astro site — home + filterable gallery + per-loader playground pages + docs, all generated from
  the registry. Copy buttons, state switchers, live controls.

**Not done yet (next up):**

- ⬜ Lottie tier (the one remaining rendering type; needs a small player dependency).
- ⬜ Framework usage tabs (React/Vue/Svelte) on detail pages.
- ⬜ `npx orbux add` CLI over the registry (Phase 2).
- ⬜ CI (schema validation, typecheck, Playwright preview capture), automated preview thumbnails.
- ⬜ AI-SDK / AG-UI state adapters (Phase 3).

---

## 1. Vision

Every AI product ships a "thinking…" indicator, a streaming shimmer, a tool-call spinner, or a glowing orb. Today those are hand-rolled, one-off, or scavenged from generic loader galleries that know nothing about *agent state*.

**OrbUX** is a single, curated, open-source home for these visuals. It is:

- **Comprehensive** — spans four rendering tiers (CSS/SVG, Canvas 2D, WebGL/shaders, Lottie), so it covers the tiny and the spectacular in one place.
- **Agent-aware** — loaders understand states like `thinking`, `streaming`, `tool-calling`, `done`, `error`. This is what makes them *AI* loaders, not generic spinners.
- **Framework-agnostic** — shipped as standard Web Components + CSS, so they drop into React, Vue, Svelte, Angular, or plain HTML unchanged.
- **Copy-paste first** — browse a gallery, copy the code, own it. No runtime lock-in. (A shadcn-style CLI follows in v2.)

If it works, an engineer thinking "I need an AI loader" reaches for OrbUX the way they reach for shadcn/ui for components or Lucide for icons.

---

## 2. Positioning & differentiation

| Project | What it is | Gap OrbUX fills |
|---|---|---|
| [reactbits.dev/backgrounds/orb](https://www.reactbits.dev/backgrounds/orb) | Beautiful React + WebGL effects, copy-paste | React-only; decorative, not state-aware; not loader-focused |
| [loaders.wtf](https://www.loaders.wtf/) | Big gallery of pure-CSS loaders | Generic spinners; no WebGL/orb tier; no agent states; not framework components |
| Lottiefiles / uiball / SVG spinner packs | Individual assets or single-tier libs | Fragmented; single-technique; no unifying API or state model |

**OrbUX's wedge:** *the only collection that spans every rendering technique AND models agent lifecycle state under one consistent, framework-agnostic API.*

---

## 3. Locked decisions (from scoping Q&A)

| # | Decision | Choice |
|---|---|---|
| 1 | Distribution | **Copy-paste registry** (shadcn / reactbits style); registry is machine-readable from day 1 |
| 2 | Tech target | **Framework-agnostic** — Web Components + CSS |
| 3 | Rendering tiers | **All four**: CSS/SVG, Canvas 2D, WebGL/shaders, Lottie/JSON |
| 4 | AI differentiator | **State-driven agent phases** |
| 5 | Docs/gallery site | **Astro** (islands; framework-agnostic; MDX docs) |
| 6 | State model | **Own canonical set** + user-defined custom states |
| 7 | v1 breadth | **Broad sampler** (~12–15 loaders across all tiers) |
| 8 | v1 delivery | **Gallery + copy button**; CLI in v2 (registry structured for it now) |

### Assumptions to confirm (sensible defaults chosen; flag if wrong)
- **Name:** `OrbUX`; component tag prefix `orbux-` (configurable). NPM scope `@orbux/*`.
- **Language:** TypeScript.
- **Monorepo tooling:** pnpm workspaces + Turborepo; **Biome** for lint/format.
- **License:** MIT.
- **Hosting:** static deploy (Vercel / Netlify / GitHub Pages).

---

## 4. Core concepts

### 4.1 The canonical agent state model

A single enum every loader can map to. Loaders declare which states they *support*; unsupported states fall back gracefully (usually to the nearest active state or a neutral loop).

| State | Meaning | Typical motion feel |
|---|---|---|
| `idle` | Present but not working | Slow breathing / near-still |
| `thinking` | Reasoning; indeterminate | Churning, orbiting, morphing |
| `streaming` | Emitting output tokens | Flowing, shimmering, rippling |
| `tool-calling` | Executing a tool/action | Mechanical, pulsing, "working" |
| `waiting` | Awaiting human/user input | Gentle idle w/ subtle prompt cue |
| `done` | Completed successfully | Settle → bloom / checkmark |
| `error` | Failed | Desaturate → shake / collapse |

Plus:
- **`progress`** (0–1) — optional determinate value; loaders that support it show a fill/arc, others ignore it.
- **Custom states** — arbitrary strings; a loader may define bespoke states and document them.

**Design principle:** the state model is *transport-agnostic*. It does not depend on any AI SDK. v2 ships thin **adapter mappings** (e.g. Vercel AI SDK / AG-UI protocol → OrbUX states) so it drops into common pipelines with zero glue.

### 4.2 Component contract (the "OrbUX API")

Every loader — regardless of tier — exposes the same surface:

**Attributes / properties**
- `state` — current agent state (default `thinking`)
- `progress` — 0–1, optional (determinate loaders)
- `size` — CSS length (default via `--orbux-size`)
- `speed` — animation speed multiplier (1 = default)
- `label` — accessible text (default derived from `state`)
- `paused` — boolean, freezes animation

**Theming (CSS custom properties)** — no rebuild needed:
```
--orbux-size, --orbux-speed,
--orbux-color, --orbux-color-2,
--orbux-color-success, --orbux-color-error
```

**Shadow parts** — `::part(...)` exposed for deep restyling where sensible.

**Events** (where meaningful) — e.g. `orbux:done` fired when a `done` transition animation completes (so apps can chain UI).

**Baseline behaviors baked into every loader:**
- Respects `prefers-reduced-motion` (swaps to a minimal/static presentation).
- Sets `role="status"` + `aria-live="polite"` + `aria-label`.
- Auto-pauses when offscreen or tab hidden (IntersectionObserver + `visibilitychange`) for performance.

### 4.3 Rendering tiers

| Tier | Use for | Dependencies | Bundle budget (target) |
|---|---|---|---|
| **CSS/SVG** | Spinners, dots, bars, morphs, shimmers | none | < 3 KB |
| **Canvas 2D** | Particles, node graphs, waveforms | none (raw canvas) | < 8 KB |
| **WebGL/shaders** | Glowing fluid orbs, plasma, metaballs | [OGL](https://github.com/oframe/ogl) (tiny) or raw WebGL | < 20 KB + OGL |
| **Lottie/JSON** | Designer-authored AE animations | `@lottiefiles/dotlottie-web` (lazy-loaded) | player loaded on demand |

Each loader's page clearly labels its tier and dependency footprint so users choose consciously.

---

## 5. Architecture

### 5.1 Monorepo layout
```
orbux/
├─ packages/
│  ├─ core/            # shared: state types, base element class, theming tokens,
│  │                   #         reduced-motion + visibility helpers, a11y utils
│  ├─ loaders/         # source of truth: one self-contained folder per loader
│  │  └─ pulse-orb/
│  │     ├─ pulse-orb.ts        # the component
│  │     ├─ pulse-orb.css       # (if applicable)
│  │     ├─ meta.json           # registry metadata (schema-validated)
│  │     ├─ preview.png|.webm   # auto-captured
│  │     └─ README.md           # usage + notes
│  └─ cli/             # (v2) `npx orbux add <name>`
├─ registry/           # GENERATED machine-readable index: registry.json + per-item json
├─ apps/
│  └─ site/            # Astro gallery + MDX docs + live playground
├─ scripts/            # build-registry, capture-previews, new-loader scaffolder
└─ .github/            # CI: schema validation, preview capture, a11y/perf checks
```

**Copy-paste vs shared-core tension (important):** because users copy a loader into *their* project, each loader must be **as self-contained as practical** — no heavy import from `core`. Strategy:
- Keep shared logic tiny and **inlinable**; loaders import from `core` during development, but the **build/registry step resolves & inlines** those internal deps into the distributed snippet.
- The registry records each loader's *external* deps (e.g. OGL) so the (v2) CLI and the copy UI can surface install instructions.

### 5.2 Registry format (machine-readable from day 1)

`meta.json` per loader (validated in CI against a JSON Schema):
```json
{
  "id": "pulse-orb",
  "name": "Pulse Orb",
  "tier": "webgl",
  "tags": ["orb", "glow", "hero", "fluid"],
  "states": ["idle", "thinking", "streaming", "done", "error"],
  "supportsProgress": false,
  "dependencies": { "ogl": "^1.0.0" },
  "internalDeps": ["core/base-element", "core/state"],
  "files": ["pulse-orb.ts"],
  "cssVars": ["--orbux-color", "--orbux-color-2", "--orbux-speed"],
  "author": "…",
  "license": "MIT",
  "version": "0.1.0"
}
```
`registry/registry.json` = aggregated array powering the gallery filters AND the future CLI. **The gallery is generated entirely from the registry — no manual site edits per loader.**

### 5.3 Naming conventions
- Custom element tags: `<orbux-pulse-orb>`, `<orbux-pulse-dots>`, … (kebab, prefix configurable).
- Loader IDs: kebab-case, unique, stable (used in URLs and CLI).

### 5.4 Tooling
- **TypeScript**, targeting standards-based Custom Elements (optionally Lit for ergonomics in complex loaders — evaluate; keep zero-runtime where possible).
- **Vite** for dev/build of loaders + site islands.
- **Biome** (lint + format), **Turborepo** task graph, **pnpm** workspaces.
- **Playwright** for automated preview capture + visual/a11y regression.

---

## 6. Catalog taxonomy

Loaders are browsable/filterable by:
- **Tier** — css-svg · canvas · webgl · lottie
- **State support** — which agent states it handles
- **Vibe/tags** — minimal, playful, premium, orb, particle, waveform, skeleton, mechanical, hero, inline
- **Footprint** — dependency-free vs requires-lib
- **Placement** — inline (next to text) · block · full-screen/background

---

## 7. v1 loader lineup (~14, broad sampler)

**CSS/SVG (6)** — dependency-free, ship fast
1. **Pulse Dots** — three breathing dots (`thinking`, `streaming`)
2. **Orbit Ring** — ring with orbiting satellite (`tool-calling`)
3. **Shimmer Skeleton** — streaming text shimmer/skeleton (`streaming`, `progress`)
4. **Morph Blob** — SVG shape-morphing blob (`thinking`)
5. **Wave Bars** — equalizer bars (`streaming`, listening)
6. **Typing Caret** — blinking caret + trailing dots (`streaming`)

**Canvas 2D (3)**
7. **Particle Swarm** — particles orbit → converge on `done`
8. **Neural Nodes** — animated node/edge graph (`thinking`/reasoning)
9. **Ripple Field** — concentric ripples that intensify with state

**WebGL / shaders (3)** — the headline tier
10. **Pulse Orb** — signature glowing fluid orb (the OrbUX face)
11. **Aurora Orb** — flowing gradient plasma sphere
12. **Liquid Metal Orb** — reflective metaball

**Lottie (2)**
13. **Sparkle Burst** — AI sparkle, great for `done`/success
14. **Thinking Loop** — designer-authored looping "thinking" mark

Each ships with all supported states wired, reduced-motion fallback, and a preview.

---

## 8. Showcase site (Astro)

- **Home** — hero with a live signature orb reacting to a state toggle; the pitch; quick "copy your first loader".
- **Gallery** — grid of live previews; filter by tier/state/tags/footprint; each card has a **state switcher** (hover/click to cycle `thinking → streaming → done`), size/speed/color controls, and a **Copy** button.
- **Loader detail page** (generated from `meta.json`):
  - Live interactive playground (state, size, speed, colors).
  - Code panel with usage tabs: **HTML / React / Vue / Svelte** (same component, different mount syntax).
  - Props & CSS-vars reference table, supported states, dependency & bundle-size note, a11y notes.
- **Docs (MDX)** — Getting started · The state model · Theming · Accessibility & performance · Contributing.
- **Contribute** — how to add a loader; design guidelines.

---

## 9. Accessibility & performance standards (non-negotiable)

- `prefers-reduced-motion: reduce` → minimal or static presentation on **every** loader.
- Screen-reader friendly: `role="status"`, `aria-live`, meaningful `label` per state; never rely on color alone.
- Auto-pause offscreen / on hidden tab; WebGL clamps devicePixelRatio and can share a single GL context.
- CSS loaders animate only `transform`/`opacity`. Per-tier bundle budgets (see §4.3) enforced in CI.
- Lottie player is **lazy-loaded** only when a Lottie loader mounts.

---

## 10. Contribution flywheel (how OrbUX becomes "the medium")

The project is only "the only medium" if contributing a new loader is easy and the gallery updates itself.

- `pnpm new:loader` scaffolder → generates folder, stub component, `meta.json`, README.
- CI validates `meta.json` against schema, runs a11y + reduced-motion + bundle-budget checks, and **auto-captures the preview** via Playwright.
- Gallery is regenerated from the registry on every merge — **zero manual site editing** to publish a loader.
- Clear **design guidelines** (motion principles, state semantics, theming via tokens, footprint expectations) + PR template + a "good first loader" list.

---

## 11. Distribution & versioning

- **v1:** GitHub repo + Astro gallery with copy buttons. Each loader independently copy-pasteable.
- **v2:** `@orbux/cli` — `npx orbux add pulse-orb` copies component + resolves external deps (shadcn-style), reading `registry.json`.
- Optional **`@orbux/core`** npm package for those who prefer `install` over copy (loaders remain copyable regardless).
- Semantic versioning; changesets for release notes; loaders carry individual `version` in meta.

---

## 12. Roadmap / milestones

**Phase 0 — Foundation**
Repo + monorepo tooling · `core` (state types, base element, theming tokens, a11y/visibility helpers) · registry JSON schema + build script · loader scaffolder · CI (schema + preview capture).

**Phase 1 — v1 launch**
Build the 14 loaders across all tiers · Astro gallery + detail pages + playground · MDX docs · deploy · README + landing · announce (HN / Reddit / X / Bluesky / dev.to).

**Phase 2 — CLI & depth**
`npx orbux add` CLI over the registry · framework usage examples · more loaders (community + core) · richer playground controls · optional `@orbux/core` package.

**Phase 3 — Ecosystem**
AI-SDK / AG-UI **state adapters** · theming presets/skins · a "compose your loader" builder · themed collections · contribution surge tooling.

**Phase 4 — Stability**
v1.0 API freeze & guarantees · versioning discipline · docs polish · sustained marketing.

---

## 13. Risks & open questions

- **Copy-paste ↔ shared-core tension** — must nail the inline-on-build strategy so snippets stay self-contained (§5.1).
- **WebGL perf on low-end/mobile** — need graceful degradation + reduced-motion + DPR clamping.
- **Lottie weight** — lazy-load the player; keep JSON small; consider dotLottie.
- **Web Components DX in React** — property/attribute handling differed pre-React 19; document per-framework usage; provide thin optional wrappers if needed.
- **Naming & domain** — confirm `OrbUX` + secure `orbux.dev`/npm scope; ensure no trademark clash.
- **Scope creep of "all sorts of designs"** — the taxonomy + contribution pipeline are what keep breadth sustainable rather than a burden on core maintainers.

---

## 14. Success metrics

- GitHub stars & forks; number of **community-contributed loaders** merged (the real "is it the medium?" signal).
- Gallery visits & copy-button clicks; (v2) CLI installs.
- Loaders spanning all four tiers with full state coverage.
- Inbound references ("I used OrbUX for our agent's thinking indicator").

---

## 15. Immediate next steps

1. Confirm assumptions in §3 (name, tag prefix, license, tooling).
2. Scaffold the monorepo (Phase 0).
3. Lock the `core` state model + base component contract as code.
4. Build **Pulse Orb** end-to-end (WebGL) + **Pulse Dots** (CSS) as the two reference implementations that prove the contract across tiers.
5. Stand up the Astro gallery reading from the registry, with those two loaders live.
