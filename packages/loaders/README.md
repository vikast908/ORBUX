# @vikast908/loaders

OrbUX loaders for agent and AI interfaces.

This package contains the full loader catalog across CSS, Canvas 2D, and WebGL tiers. Import the package root to register every loader, or import a subpath to register just one.

## Install

```bash
npm install @vikast908/loaders@0.1.1 @vikast908/core@0.1.1
```

Published on npm as **`@vikast908/loaders`** (depends on **`@vikast908/core`**). Prefer `0.1.1` or
newer — `0.1.0` incorrectly listed `@orbux/core@workspace:*` and does not install cleanly. In this
monorepo after a workspace build, the same imports work via `workspace:*` linking.

## Use

```js
import '@vikast908/loaders/pulse-orb';
import '@vikast908/loaders/pulse-dots';

const orb = document.querySelector('orbux-pulse-orb');
orb.state = 'thinking';
```

```css
@import "@vikast908/loaders/preflight.css";
```

```html
<orbux-pulse-orb state="streaming" size="140px"></orbux-pulse-orb>
```

## Subpath exports

Every loader is available as `@vikast908/loaders/<id>` (for example `@vikast908/loaders/ember-flame`). The package also exports `preflight.css` for layout stability before custom elements upgrade.

## Standalone HTML

The gallery build produces a self-contained HTML file per loader (`apps/site/public/orbux/<id>.html`) with the minified browser bundle inlined. Use **Download HTML** on any loader detail page, or open the file directly in a browser.

## Workspace

In this monorepo, after `pnpm install` and a package build, the same import paths work via `workspace:*` linking. The package is published from `packages/loaders`.
