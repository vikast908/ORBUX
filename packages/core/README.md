# @vikast908/core

Shared foundation for OrbUX loaders.

This package provides the agent-state model, base custom element classes, motion helpers, and theme token plumbing used by `@vikast908/loaders`.

## Install

```bash
npm install @vikast908/core@0.1.1
```

Published on npm as **`@vikast908/core`** (Plan A — this is the permanent public scope). Prefer
`0.1.1` or newer. In this monorepo after `pnpm install` and `pnpm --filter @vikast908/core build`,
the same import path works via workspace linking.

## Use

```js
import { OrbuxElement, Canvas2DElement, ShaderElement } from '@vikast908/core';
import { AGENT_STATES, type AgentState } from '@vikast908/core';
```

## Public surface

- `OrbuxElement` — shared contract: `state`, `progress`, `size`, `speed`, `label`, `paused`, a11y, reduced-motion, offscreen/tab pause
- `Canvas2DElement` — Canvas 2D base with DPR scaling and render loop
- `ShaderElement` — WebGL fragment-shader base with resize and CSS fallback
- `AGENT_STATES` / `AgentState` — canonical agent lifecycle names
- Theme tokens (`--orbux-*`) and motion helpers

The package is published from the `packages/core` workspace. Its public entry point is `.` only.
