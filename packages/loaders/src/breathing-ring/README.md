# Breathing Ring

A soft glowing ring that breathes while a dashed segment slowly rotates around it. Calm and
meditative: slow when idle, brighter and faster while streaming, the segment spins up while calling a
tool, a solid green ring on `done`, red on `error`.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@orbux/core`)
- **Progress:** not supported

```html
<orbux-breathing-ring state="idle" size="64px"></orbux-breathing-ring>
```

Themed via `--orbux-color`, `--orbux-color-2`, `--orbux-color-success` / `--orbux-color-error`. Respects
`prefers-reduced-motion` and auto-pauses offscreen.
