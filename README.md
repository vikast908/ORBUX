<div align="center">

# OrbUX

**The MIT-licensed home for AI / agent loaders, preparing for public open-source launch.**

From dependency-free CSS spinners to GPU-accelerated WebGL orbs — every loader speaks one
framework-agnostic API and understands *agent state* (`thinking`, `streaming`, `tool-calling`,
`done`, `error`).

**237 loaders** · CSS/SVG · Canvas 2D · WebGL · zero runtime dependencies · MIT

</div>

---

## Why

Every AI product ships a "thinking…" indicator. Today they're hand-rolled one-offs, or scavenged
from generic loader galleries that know nothing about agent state. OrbUX is a single, curated
collection that spans **every rendering technique** and models the **agent lifecycle**.

- **Framework-agnostic** — standard Web Components + CSS. Works in React, Vue, Svelte, Angular, or plain HTML.
- **State-driven** — set `state="streaming"` and the loader responds.
- **Copy-paste first** — browse the gallery, copy the code, own it. No runtime lock-in.
- **Three implemented tiers** — CSS/SVG · Canvas 2D · WebGL/shaders. Lottie remains a future tier.

## Quick start

Register only the loader you need through its package subpath, then use the tag anywhere:

```js
import '@orbux/loaders/pulse-orb';
import '@orbux/loaders/pulse-dots';
```

```html
<orbux-pulse-orb state="thinking" size="140px"></orbux-pulse-orb>
<orbux-pulse-dots state="streaming"></orbux-pulse-dots>
```

Drive it from your agent code:

```js
const orb = document.querySelector('orbux-pulse-orb');
orb.state = 'tool-calling';   // idle | thinking | streaming | tool-calling | waiting | done | error
orb.progress = 0.6;           // optional 0..1 for determinate loaders
```

Theme it with CSS custom properties — no rebuild:

```css
orbux-pulse-orb {
  --orbux-size: 160px;
  --orbux-width: 160px;
  --orbux-height: 72px;
  --orbux-color: #6366f1;
  --orbux-color-2: #a855f7;
  --orbux-color-success: #22c55e;
  --orbux-color-error: #ef4444;
  --orbux-color-progress: #38bdf8;
}
```

## The collection

| Tier | Loaders |
| --- | --- |
| **CSS/SVG** (226) | 26 handcrafted loaders—including 12 signature effects—plus 200 structural recipes spanning 20 forms and 10 motion topologies |
| **Canvas 2D** (5) | Particle Swarm · Neural Nodes · Ripple Field · Flow Field · Waveform Scope |
| **WebGL** (6) | Pulse Orb · Aurora Orb · Liquid Metal · Plasma Field · Gradient Blob · Energy Core |

The recipe catalog combines 20 genuinely different structures with 10 motion topologies. State,
size, speed, and color remain runtime controls on each component; they are never counted as separate
loaders.

The signature collection is authored loader-by-loader rather than generated: anime-inspired energy
and shadow effects, flame, smoke, water, ice, lightning, magic, cosmic, and cyber motion systems each
own their silhouette, material behavior, rhythm, and preview palette.

`packages/loaders/src/recipe-catalog.json` is the canonical recipe manifest. Run
`pnpm catalog:generate` after changing it; generated adapter folders are marked and reconciled
automatically. Catalog sizes are measured from minified browser bundles and displayed gzip-compressed.

Every loader reacts to all seven states, is themeable via `--orbux-*`, and inherits reduced-motion,
`role="status"`, and offscreen auto-pause from the base classes. All are dependency-free (raw WebGL —
no Three/OGL, no Lottie player).

For layouts sensitive to upgrade timing, import `@orbux/loaders/preflight.css`. When theme tokens
change on an ancestor, call `loader.refreshTheme()` or dispatch `orbux:themechange` on `window`.

## Repository layout

```
packages/core      # @orbux/core — state model + base classes:
                   #   OrbuxElement (contract, a11y, reduced-motion, pause),
                   #   Canvas2DElement (canvas + DPR + loop),
                   #   ShaderElement (full-screen fragment-shader boilerplate)
packages/loaders   # @orbux/loaders — one self-contained folder per loader (component + meta.json + README)
registry/          # schema.json + generated registry.json (powers the gallery + future CLI)
apps/site          # Astro gallery + docs (auto-generated from the registry)
scripts/           # build-registry.mjs, new-loader.mjs (scaffolder)
```

## Develop

```bash
pnpm install
pnpm dev           # build the registry, then run the Astro gallery at localhost:4321
pnpm registry      # regenerate registry/registry.json
pnpm typecheck     # typecheck core, loaders, and the Astro site
pnpm browser-bundles # build /orbux/<id>.js modules used by copy snippets
pnpm site:build    # build the registry + static gallery
pnpm new:loader <id> [css-svg|canvas|webgl|lottie]   # scaffold a new loader
```

Adding a loader: `pnpm new:loader my-loader canvas`, implement it, register it in
`packages/loaders/src/index.ts`, run `pnpm registry` — the gallery picks it up automatically.

See [`PLAN.md`](./PLAN.md) for the full specification and [`RESUME.md`](./RESUME.md) for current
status and next steps.

## Community

- Read [CONTRIBUTING.md](./CONTRIBUTING.md) before proposing a loader or submitting code.
- Use the [issue chooser](https://github.com/vikast908/ORBUX/issues/new/choose) for bugs,
  documentation, features, and loader proposals; pull requests receive the
  [review template](./.github/pull_request_template.md) automatically.
- Follow the [Code of Conduct](./CODE_OF_CONDUCT.md) in every project space.
- Use [SUPPORT.md](./SUPPORT.md) to choose the right help or issue channel.
- Follow [SECURITY.md](./SECURITY.md) before disclosing a vulnerability; public reports are prohibited.
- Project roles and decisions are described in [GOVERNANCE.md](./GOVERNANCE.md).
- User-facing changes are tracked in [CHANGELOG.md](./CHANGELOG.md).

## License

[MIT](./LICENSE) © OrbUX contributors
