<div align="center">

# OrbUX

**92 living orbs that show what your AI agent is doing.**

[Live demo](https://orbuxloaders.vercel.app) · [Watch the tour](docs/media/tour.mp4) · [Quick start](#quick-start) · [The collection](#the-collection) · [Changelog](./CHANGELOG.md)

[![npm](https://img.shields.io/npm/v/@vikast908/loaders?label=npm&color=5b46d6)](https://www.npmjs.com/package/@vikast908/loaders)
[![license](https://img.shields.io/badge/license-MIT-5b46d6)](./LICENSE)
![runtime dependencies](https://img.shields.io/badge/third--party%20dependencies-0-5b46d6)

<br />

<img src="docs/media/hero.webp" alt="Ten OrbUX orbs, including a black hole, a crystal ball, a cat, and a campfire, changing together from thinking to tool-calling to streaming to done" width="900" />

</div>

OrbUX is a set of animated loaders for chat apps, copilots, and agents. You set one state, such as
`thinking` or `streaming`, and the orb acts it out. Every orb is a standard Web Component drawn in
WebGL, with a transparent background, so it sits on any page.

```html
<orbux-crystal-ball state="thinking" size="160px"></orbux-crystal-ball>
```

## Watch the tour

<a href="docs/media/tour.mp4">
  <img src="docs/images/hero-preview.png" alt="The OrbUX home page: a glass Pulse Orb in front of the word thinking, with a dock of agent states below" width="900" />
</a>

**[▶ Play the 28-second tour](docs/media/tour.mp4)**: the home page, the full collection, and one orb up close.

## One state, and the orb acts it out

A normal spinner only knows on and off. An agent also uses tools, waits for you, finishes, fails, and
gets stopped. Each orb has its own picture for all eight.

<p align="center">
  <img src="docs/media/states.webp" alt="A cat, a lightbulb, a book, and a campfire, each shown in all eight agent states" width="900" />
</p>

| State | When to use it |
| --- | --- |
| `idle` | Nothing is running |
| `thinking` | The model is working before it answers |
| `tool-calling` | It is searching, reading files, or running code |
| `streaming` | The answer is arriving |
| `waiting` | It needs something from the user |
| `done` | It finished |
| `error` | It failed |
| `cancelled` | The user stopped it |

## Why OrbUX

- **Works anywhere.** Standard Web Components run in React, Vue, Svelte, Angular, and plain HTML.
- **Transparent.** No panel or background, on dark and light pages.
- **As many as you like.** All orbs on a page share one WebGL context, and they pause off screen.
- **Accessible.** Screen readers hear state changes, and reduced-motion settings are respected.
- **Yours to color.** Each orb has a palette per state, and two CSS properties replace it with yours.
- **Light to install.** Import only the orbs you use. There are no third-party runtime dependencies.

## Quick start

### Install from npm

Packages ship under the **`@vikast908`** scope (product tags stay `orbux-*`):

| Package | npm |
| --- | --- |
| `@vikast908/core` | [npmjs.com/package/@vikast908/core](https://www.npmjs.com/package/@vikast908/core) |
| `@vikast908/loaders` | [npmjs.com/package/@vikast908/loaders](https://www.npmjs.com/package/@vikast908/loaders) |

```bash
npm install @vikast908/loaders@2.0.0 @vikast908/core@2.0.0
```

**Use `2.0.0` or newer.** (`@vikast908/loaders@0.1.0` shipped with a broken dependency and is
deprecated on npm, so avoid it.)

Register only the orbs you need:

```js
import '@vikast908/loaders/pulse-orb';
import '@vikast908/loaders/crystal-ball';
```

```html
<orbux-pulse-orb state="thinking" size="140px"></orbux-pulse-orb>
<orbux-crystal-ball state="streaming" size="140px"></orbux-crystal-ball>
```

Drive it from your agent code:

```js
const orb = document.querySelector('orbux-pulse-orb');
orb.state = 'tool-calling';   // idle | thinking | streaming | tool-calling | waiting | done | error | cancelled
orb.progress = 0.6;           // optional 0..1 for determinate loaders
orb.pulse();                  // optional: call per streamed token to track real throughput
```

Listen for transitions, or map an SDK onto the state model with the optional, tree-shakeable
`@vikast908/core/adapters` (Vercel AI SDK, AG-UI, OpenAI streaming, abort → `cancelled`):

```js
orb.addEventListener('orbux:statechange', (e) => console.log(e.detail.previous, '→', e.detail.state));

import { fromVercelStatus } from '@vikast908/core/adapters';
orb.state = fromVercelStatus(status, { hasMessages: messages.length > 0 });
```

Theme it with CSS custom properties. No rebuild is needed:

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
  --orbux-speed: 1; /* optional; same as the speed attribute */
}
```

### Standalone HTML (no build)

Every loader also ships as a self-contained HTML demo with the minified bundle inlined. On a loader
detail page use **Download HTML** or **Copy HTML** (`✓ Copied` / `Copy failed`), or build the demos:

```bash
pnpm browser-bundles
# → apps/site/public/orbux/<id>.html  (open in any browser)
# → apps/site/public/orbux/<id>.js    (ESM browser bundle)
```

With the site running: `/orbux/pulse-orb.html` or **Download HTML** on `/loaders/pulse-orb`. The
detail page inspector adjusts state, size, speed, colors, and progress. Double-click progress to
turn it off.

### No build (CDN)

Load a single loader straight from a CDN as an ES module, with no bundler or install step:

```html
<script type="module">
  import 'https://cdn.jsdelivr.net/npm/@vikast908/loaders@2.0.0/pulse-orb/+esm';
</script>
<orbux-pulse-orb state="thinking" size="140px"></orbux-pulse-orb>
```

## The collection

92 orbs, grouped by what the agent is doing. The groups are suggestions: every orb supports every state.

### Thinking

<p align="center">
  <img src="docs/media/thinking.webp" alt="The Thinking orbs moving, including a neural web, a lava lamp, a solar system, and a tornado" width="840" />
</p>

<details>
<summary>All 18 names</summary>

Neural Web · Event Horizon · Thought Knot · Ink Drop · Galaxy · Maze · Frost · Murmuration · Lava
Lamp · Solar System · Kaleidoscope · Crystal Ball · Lightbulb · Tornado · Fractal Bloom · DNA Helix
· Domino Spiral · Constellation

</details>

### Using tools

<p align="center">
  <img src="docs/media/tools.webp" alt="The Using tools orbs moving, including a compass, a safe dial, clockwork, and a 3D printer" width="840" />
</p>

<details>
<summary>All 18 names</summary>

Gyroscope · Circuit · Prism Gem · Cube Shift · Radar · Origami · Liquid Metal · Clockwork · Compass
· Safe Dial · Petri Dish · Satellite · Magnet · Puzzle Globe · 3D Printer · Fingerprint · Laser
Cutter · Tiny City

</details>

### Writing the answer

<p align="center">
  <img src="docs/media/writing.webp" alt="The Writing the answer orbs moving, including a fountain pen, a typewriter, a neon sign, and a music box" width="840" />
</p>

<details>
<summary>All 18 names</summary>

Glyph Globe · Fiber Optic · Loom · Light Trail · Dot Globe · Hourglass · Gradient Blob · Rain Glass
· Fountain Pen · Typewriter · Split Flap · Neon Sign · Zen Garden · Open Book · Skywriter ·
Waterfall · Pixel Canvas · Music Box

</details>

### Voice

<p align="center">
  <img src="docs/media/voice.webp" alt="The Voice orbs moving, including a songbird, a blue whale, a vinyl record, and a radio" width="840" />
</p>

<details>
<summary>All 18 names</summary>

Iris · Voice Ribbon · Jellyfish · Vinyl · Pulse Orb · Cymatics · Sound Burst · Harp · Speaker Cone ·
Songbird · Blue Whale · Drum Skin · Piano Ring · Wind Chimes · Singing Bowl · Radio Dial · Tuning
Fork · Bell

</details>

### Waiting and background

<p align="center">
  <img src="docs/media/waiting.webp" alt="The Waiting and background orbs moving, including a moon, a snow globe, a sleeping cat, and a lighthouse" width="840" />
</p>

<details>
<summary>All 20 names</summary>

Moon Phase · Aurora Orb · Snow Globe · Terrarium · Candle · Soap Bubble · Storm Globe · Energy Core
· Firefly Jar · Plasma Field · Fish Bowl · Campfire · Sleeping Cat · Lighthouse · Coffee Cup ·
Sunset · Lotus Pond · Dandelion · Paper Lantern · Wave in a Bottle

</details>

## Browse and tune

The site shows every orb on one page, in dark or light. One dock at the bottom changes all of them at once.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/images/collection-light.png" />
    <img src="docs/images/collection.png" alt="The collection page: orbs grouped by what the agent is doing, above the agent state dock" width="900" />
  </picture>
</p>

Open any orb to change its size, speed, colors, and progress, then copy the code or download it as a
single HTML file.

<p align="center">
  <img src="docs/images/loader-inspector.png" alt="The page for Event Horizon, with size, speed, progress, and color controls" width="900" />
</p>

## Repository layout

```
packages/core      # @vikast908/core: state model + base classes
                   #   OrbuxElement (contract, a11y, reduced-motion, pause),
                   #   Canvas2DElement (canvas + DPR + loop),
                   #   ShaderElement (full-screen fragment-shader boilerplate)
packages/loaders   # @vikast908/loaders: one folder per loader
registry/          # metadata schema and generated gallery registry
apps/site          # Astro gallery and documentation
scripts/           # registry, catalog, bundle, scaffolding, and browser/UI verification
```

## Develop

```bash
pnpm install
pnpm dev             # build the registry and run the gallery at localhost:4321
pnpm registry        # regenerate registry/registry.json
pnpm typecheck       # type-check core, loaders, and the Astro site
pnpm browser-bundles # build /orbux/<id>.js + standalone /orbux/<id>.html demos
pnpm site:build      # build the registry and static gallery
pnpm test            # build packages and run contract/catalog tests
pnpm test:browser    # Chromium lab contract
pnpm test:ui         # Chromium gallery UI audit
pnpm new:loader <id> [css-svg|canvas|webgl]   # scaffold a new loader
pnpm publish         # publish @vikast908/core then @vikast908/loaders (requires npm auth)
```

Adding a loader: `pnpm new:loader my-loader canvas`, implement it, register it in
`packages/loaders/src/index.ts`, then run `pnpm registry`. The gallery reads it automatically.

After adding or removing a loader folder, run `pnpm catalog:generate` to rebuild the package index and
exports. Loader sizes are measured from minified browser bundles and displayed gzip-compressed.

### Packages

| Package | Description |
| --- | --- |
| [`@vikast908/core`](./packages/core) | Agent state model, base elements, motion, theming |
| [`@vikast908/loaders`](./packages/loaders) | Full loader catalog and per-loader subpath exports |

Publish is automated on `v*` tags via [`.github/workflows/npm-publish.yml`](./.github/workflows/npm-publish.yml)
when `NPM_TOKEN` is configured. Locally: `pnpm publish` after `npm login`. Do not add `--dry-run` to
that command: it runs a script that publishes core for real. Preview one package instead with
`pnpm --filter @vikast908/core publish --dry-run --no-git-checks`.

See [ROADMAP.md](./ROADMAP.md) for planned work and [CHANGELOG.md](./CHANGELOG.md) for shipped changes.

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
