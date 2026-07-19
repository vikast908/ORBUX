# @orbux/loaders

OrbUX loaders for agent and AI interfaces.

This package contains the full loader catalog across CSS, Canvas 2D, and WebGL tiers. Import the package root to register every loader, or import a subpath to register just one.

## Install

```bash
npm install @orbux/loaders @orbux/core
```

The package is prepared as `0.1.0` for the public `@orbux` scope. In this monorepo after a workspace
build, the same imports work via `workspace:*` linking.

## Use

```js
import '@orbux/loaders/pulse-orb';
import '@orbux/loaders/pulse-dots';

const orb = document.querySelector('orbux-pulse-orb');
orb.state = 'thinking';
```

```css
@import "@orbux/loaders/preflight.css";
```

```html
<orbux-pulse-orb state="streaming" size="140px"></orbux-pulse-orb>
```

## Subpath exports

Every loader is available as `@orbux/loaders/<id>` (for example `@orbux/loaders/ember-flame`). The package also exports `preflight.css` for layout stability before custom elements upgrade.

## Standalone HTML

The gallery build produces a self-contained HTML file per loader (`apps/site/public/orbux/<id>.html`) with the minified browser bundle inlined. Use **Download HTML** on any loader detail page, or open the file directly in a browser.

## Workspace

In this monorepo, after `pnpm install` and a package build, the same import paths work via `workspace:*` linking. The package is published from `packages/loaders`.
