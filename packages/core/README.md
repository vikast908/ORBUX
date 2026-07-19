# @orbux/core

Shared foundation for OrbUX loaders.

This package provides the agent-state model, base custom element classes, motion helpers, and theme token plumbing used by `@orbux/loaders`.

## Install

Packages are preparing for the first public release. Inside this monorepo after `pnpm install` and `pnpm --filter @orbux/core build`:

```js
import { OrbuxElement, Canvas2DElement, ShaderElement } from '@orbux/core';
import { AGENT_STATES, type AgentState } from '@orbux/core';
```

Once published:

```bash
npm install @orbux/core
```

## Use

```js
import { OrbuxElement, Canvas2DElement, ShaderElement } from '@orbux/core';
import { AGENT_STATES, type AgentState } from '@orbux/core';
```

The package is published from the `packages/core` workspace. Its public entry point is `.` only.
