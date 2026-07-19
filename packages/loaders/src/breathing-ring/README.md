# Breathing Ring

A glowing ring with a breathing scale cycle and a rotating dashed segment. It slows while idle,
speeds up with activity, becomes green on `done`, and becomes red on `error`.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported

```html
<orbux-breathing-ring state="idle" size="64px"></orbux-breathing-ring>
```

Themed via `--orbux-color`, `--orbux-color-2`, `--orbux-color-success` / `--orbux-color-error`. Respects
`prefers-reduced-motion` and auto-pauses offscreen.
