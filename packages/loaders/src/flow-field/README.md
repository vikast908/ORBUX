# Flow Field

Particles advected by a smooth pseudo-noise flow field, leaving short fading trails. Elegant
generative motion: calm drift when idle, fast flow while streaming, converging on `done`, turbulent
on `error`.

- **Tier:** Canvas 2D · **Dependencies:** none (extends `@orbux/core`)
- **Progress:** not supported

```html
<orbux-flow-field state="streaming" size="150px"></orbux-flow-field>
```

Themed via `--orbux-color`, `--orbux-color-2`, `--orbux-color-success` / `--orbux-color-error`. Auto-pauses offscreen; static
frame under `prefers-reduced-motion`.
