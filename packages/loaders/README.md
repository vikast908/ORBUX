# @vikast908/loaders

92 living orbs that show what your AI agent is doing.

<img src="https://raw.githubusercontent.com/vikast908/ORBUX/main/docs/media/hero.webp" alt="Ten OrbUX orbs changing together from thinking to tool-calling to streaming to done" width="900" />

[See them all](https://orbuxloaders.vercel.app/collection). Every orb is a transparent WebGL Web Component. Import a
subpath to register one, or the package root to register everything.

## Install

```bash
npm install @vikast908/loaders@2.0.0 @vikast908/core@2.0.0
```

Published on npm as **`@vikast908/loaders`** (depends on **`@vikast908/core`**). Prefer `2.0.0` or
newer. `0.1.0` incorrectly listed `@orbux/core@workspace:*` and does not install cleanly. In this
monorepo after a workspace build, the same imports work via `workspace:*` linking.

## Use

```js
import '@vikast908/loaders/pulse-orb';
import '@vikast908/loaders/crystal-ball';

const orb = document.querySelector('orbux-pulse-orb');
orb.state = 'thinking'; // idle | thinking | streaming | tool-calling | waiting | done | error | cancelled
orb.progress = 0.6;      // optional 0..1 for determinate loaders
orb.pulse();             // optional: call per streamed token to track real throughput

orb.addEventListener('orbux:statechange', (e) => console.log(e.detail.previous, '→', e.detail.state));
```

```css
@import "@vikast908/loaders/preflight.css";
```

```html
<!-- show-label renders a visible caption; quiet silences the ARIA live region -->
<orbux-pulse-orb state="streaming" size="140px" show-label label="Generating…"></orbux-pulse-orb>
```

Every loader reacts to all eight agent states, is themeable through `--orbux-*`, and inherits
reduced-motion, `role="status"`, debounced screen-reader announcements, and offscreen pause from
`@vikast908/core`. Orbs dim and desaturate when
cancelled. To map an SDK onto the state model, use
the [`@vikast908/core/adapters`](../core) entry point (Vercel AI SDK, AG-UI, OpenAI streaming).

## Subpath exports

Every loader is available as `@vikast908/loaders/<id>` (for example `@vikast908/loaders/neural-web`). The package also exports `preflight.css` for layout stability before custom elements upgrade.

## Standalone HTML

The gallery build writes a self-contained HTML file per loader at
`apps/site/public/orbux/<id>.html` (minified browser bundle inlined). On a detail page: **Download
HTML** saves the file; **Copy HTML** puts the markup on the clipboard and shows `✓ Copied` or
`Copy failed`. You can also open the HTML file in a browser.

## Workspace

In this monorepo, after `pnpm install` and a package build, the same import paths work via `workspace:*` linking. The package is published from `packages/loaders`.
