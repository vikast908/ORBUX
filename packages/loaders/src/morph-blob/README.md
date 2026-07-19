# Morph Blob

A gradient blob that fluidly morphs its shape while slowly rotating. Faster while streaming, blockier
while calling a tool, a smooth green circle on `done`, red and jittery on `error`.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported

```html
<orbux-morph-blob state="thinking" size="64px"></orbux-morph-blob>
```

Themed via `--orbux-color`, `--orbux-color-2`, `--orbux-color-success` / `--orbux-color-error`. Respects
`prefers-reduced-motion` and auto-pauses offscreen.
