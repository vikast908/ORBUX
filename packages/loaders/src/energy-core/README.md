# Energy Core

A pulsing hot core with a turbulent corona of flares. Intense while streaming, unstable red on
`error`, calm green on `done`. Supports a `progress` ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported
- **Fallback:** CSS radial gradient when WebGL is unavailable

```html
<orbux-energy-core state="streaming" size="160px"></orbux-energy-core>
```

Themed via `--orbux-color` / `--orbux-color-2` (active states; `done`/`error` stay semantic).
Clamps DPR to 2, auto-pauses offscreen.
