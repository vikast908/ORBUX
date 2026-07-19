# @orbux/core

Shared foundation for OrbUX loaders.

This package provides the agent-state model, base custom element classes, motion helpers, and theme token plumbing used by `@orbux/loaders`.

## Install

```bash
npm install @orbux/core
```

The package is prepared as `0.1.0` for the public `@orbux` scope. In this monorepo after
`pnpm install` and `pnpm --filter @orbux/core build`, the same import path works via workspace
linking.

## Use

```js
import { OrbuxElement, Canvas2DElement, ShaderElement } from '@orbux/core';
import { AGENT_STATES, type AgentState } from '@orbux/core';
```

## Public surface

- `OrbuxElement` — shared contract: `state`, `progress`, `size`, `speed`, `label`, `paused`, a11y, reduced-motion, offscreen/tab pause
- `Canvas2DElement` — Canvas 2D base with DPR scaling and render loop
- `ShaderElement` — WebGL fragment-shader base with resize and CSS fallback
- `AGENT_STATES` / `AgentState` — canonical agent lifecycle names
- Theme tokens (`--orbux-*`) and motion helpers

The package is published from the `packages/core` workspace. Its public entry point is `.` only.
