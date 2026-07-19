# Ripple Field

Concentric sonar-like ripples radiating from a pulsing core. Ring rate, speed and thickness scale
with activity: calm when idle, rapid while streaming, and sharp while calling a tool.

- **Tier:** Canvas 2D · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported

```html
<orbux-ripple-field state="streaming" size="140px"></orbux-ripple-field>
```

Themed via `--orbux-color`, `--orbux-color-2`, and `--orbux-color-success` / `--orbux-color-error` (`done`/`error`).
Auto-pauses offscreen; static frame under `prefers-reduced-motion`.
