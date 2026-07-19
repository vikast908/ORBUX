# Dot Grid

A 3×3 grid of dots doing a diagonal wave ripple. Faster while streaming, a checkerboard pulse while
calling a tool, all-green on `done`, red flicker on `error`.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported

```html
<orbux-dot-grid state="thinking" size="56px"></orbux-dot-grid>
```

Themed via `--orbux-color` and `--orbux-color-success` / `--orbux-color-error` (`done`/`error`). Respects
`prefers-reduced-motion` and auto-pauses offscreen.
