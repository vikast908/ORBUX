# @orbux/loaders

OrbUX loaders for agent and AI interfaces.

This package contains the full loader catalog across CSS, Canvas 2D, and WebGL tiers. Import the package root to register every loader, or import a subpath to register just one.

## Install

Packages are preparing for the first public release. Inside this monorepo after `pnpm install` and a workspace build:

```js
import '@orbux/loaders/pulse-orb';
```

Once published:

```bash
npm install @orbux/loaders @orbux/core
```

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

The package is published from the `packages/loaders` workspace. Subpath exports map to each loader and `preflight.css`.
