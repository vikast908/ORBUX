# RESUME — OrbUX session handoff

> Pick-up notes between sessions: what exists, what's verified, how to run it, and what to do next.
> Last updated: **2026-07-04**.

---

## TL;DR

OrbUX is an open-source collection of **AI / agent loaders** — Web Components that visualize agent
state (`idle → thinking → streaming → tool-calling → waiting → done → error`). The foundation and
**22 loaders** across CSS/SVG, Canvas 2D, and WebGL are **built and verified in a real browser**
(zero console errors). Distribution is copy-paste (shadcn-style); a CLI comes later.

- **Run it:** `pnpm install` → `pnpm dev` → http://localhost:4321
- **Full spec/roadmap:** [`PLAN.md`](./PLAN.md) (see §0 for status)
- **Repo:** https://github.com/vikast908/ORBUX

---

## What works (verified this session)

| Area | Status | Notes |
| --- | --- | --- |
| Monorepo scaffold | ✅ | pnpm workspaces + Turborepo + Biome + TS; git on `main` |
| `@orbux/core` | ✅ | typechecks clean |
| 22 loaders | ✅ | typecheck clean; **all render live, zero console errors** |
| Registry build | ✅ | `pnpm registry` → validates + inlines source into `registry.json` |
| Astro gallery + docs | ✅ | `pnpm site:build` → 24 static pages |
| Playgrounds / copy / filters | ✅ | driven entirely by `registry.json` |

**Verification method:** built the site, served it, screenshotted the full gallery + a detail page
with Playwright, checked the console (0 errors), and confirmed the faintest loader (Ripple Field)
animates at full size.

### The 22 loaders

- **CSS/SVG (11):** pulse-dots, orbit-ring, wave-bars, shimmer-lines, arc-spinner *(progress)*,
  radar-ping, morph-blob, typing-caret, dot-grid, comet-track, breathing-ring
- **Canvas 2D (5):** particle-swarm, neural-nodes, ripple-field, flow-field, waveform-scope
- **WebGL (6):** pulse-orb, aurora-orb, liquid-metal, plasma-field, gradient-blob, energy-core

All are dependency-free (raw WebGL — no Three/OGL, no Lottie player), react to all 7 states, honor
`prefers-reduced-motion` + `role="status"` + offscreen auto-pause, and are themeable via `--orbux-*`.

---

## Architecture (how it fits together)

```
packages/core/src/
  state.ts          # AgentState union, labels, ACTIVE/TERMINAL sets
  base-element.ts   # OrbuxElement — the contract every loader extends
  canvas-element.ts # Canvas2DElement — canvas + DPR + resize + loop; implement draw()
  shader-element.ts # ShaderElement — full-screen frag-shader; implement fragmentSource()+paint()
  motion.ts         # prefersReducedMotion, onReducedMotionChange, lerp, clamp
  tokens.ts         # --orbux-* custom property names
packages/loaders/src/<id>/
  <id>.ts           # the component (extends one of the 3 base classes)
  meta.json         # registry metadata (validated against registry/schema.json)
  README.md
  index.ts          # imports every loader (side-effect register) + re-exports classes
registry/
  schema.json       # JSON Schema for meta.json
  registry.json     # GENERATED — array of loaders w/ inlined source, size, tags (committed)
apps/site/          # Astro; imports @orbux/loaders as a client script, reads registry via @registry alias
scripts/
  build-registry.mjs  # scans loader folders → registry.json (validates)
  new-loader.mjs      # scaffolder
```

**Key design points**
- **The component contract lives in `OrbuxElement`.** Loaders set `usesRenderLoop`, implement
  `build()` (CSS loaders) or `draw()` / `fragmentSource()+paint()` (Canvas/WebGL bases). State is
  reflected to the host as `data-state` (CSS loaders style off it); Canvas/WebGL read `this.state`.
- **The registry is the single source of truth.** The gallery, filters, detail pages, props tables,
  and copy buttons are all generated from `registry.json`. Add a loader → run `pnpm registry` → it
  appears. No manual site edits.
- **Everything is copy-paste friendly** but currently depends on `@orbux/core`. The planned
  "inline-on-build" step (so a copied snippet carries its base-class code) is **not built yet** — see
  PLAN §5.1.

---

## Common commands

```bash
pnpm install                              # install workspace deps
pnpm dev                                  # registry + Astro dev server (localhost:4321)
pnpm registry                             # regenerate registry/registry.json
pnpm site:build                           # registry + static build (apps/site/dist)
pnpm --filter @orbux/core typecheck       # typecheck core
pnpm --filter @orbux/loaders typecheck    # typecheck all loaders
pnpm new:loader <id> [css-svg|canvas|webgl]
```

To add a loader by hand: create `packages/loaders/src/<id>/` with `<id>.ts` + `meta.json` + `README.md`,
add its `import` + `export` lines to `packages/loaders/src/index.ts`, then `pnpm registry`.

---

## Next steps (recommended order)

1. **Lottie tier** — the one rendering type not yet covered. Needs a lazy-loaded player
   (`@lottiefiles/dotlottie-web`) and 1–2 authored animations. First loader to break the
   "zero dependencies" rule, so gate the player load behind mount.
2. **Framework usage tabs** on detail pages — show React / Vue / Svelte snippets (the components are
   framework-agnostic; this is just docs + a note on React <19 attribute handling).
3. **`npx orbux add` CLI** (Phase 2) — thin CLI over `registry.json` that copies a loader + resolves
   deps into a user's project (shadcn-style). Registry already carries inlined `code`.
4. **CI** — GitHub Actions: `meta.json` schema validation, typecheck, and Playwright preview capture
   (auto-generate thumbnail images per loader for the gallery cards).
5. **AI-SDK / AG-UI state adapters** (Phase 3) — map external protocol states → OrbUX states.

---

## Known issues / gotchas

- **Copy-paste ↔ shared core:** copied loader source imports from `@orbux/core`; the inline-on-build
  step to make snippets standalone isn't built yet (PLAN §5.1).
- **pnpm build scripts:** esbuild/sharp are allow-listed via `pnpm.onlyBuiltDependencies` in the root
  `package.json`. A fresh `pnpm install` on another machine may prompt `pnpm approve-builds`.
- **Astro + workspace TS:** `apps/site/astro.config.mjs` sets `ssr.noExternal: ['@orbux/core','@orbux/loaders']`
  and a `@registry` alias to `registry/registry.json`. If loaders stop resolving, check that config.
- **Calm loaders look faint in a single frame:** ripple-field, breathing-ring, shimmer-lines,
  radar-ping are intentionally subtle in `idle`/`thinking` — they're animating, not broken.
- **No automated tests/CI yet.** Verification is currently manual (typecheck + build + browser).
- **`registry.json` is committed** (so the site builds without a pre-step in CI); regenerate it after
  any loader change with `pnpm registry`.

---

## Environment

- Windows, Node 26, pnpm 10.26, git 2.54, `gh` authenticated as `vikast908`.
- Astro 5, TypeScript 5.9, Biome 2.5, Turborepo 2.10.
