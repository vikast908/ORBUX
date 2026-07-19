# Flow Field

Particles move through a pseudo-noise flow field and leave short fading trails. They drift while
idle, move faster while streaming, converge on `done`, and become turbulent on `error`.

- **Tier:** Canvas 2D · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported

```html
<orbux-flow-field state="streaming" size="150px"></orbux-flow-field>
```

Themed via `--orbux-color`, `--orbux-color-2`, `--orbux-color-success` / `--orbux-color-error`. Auto-pauses offscreen; static
frame under `prefers-reduced-motion`.
