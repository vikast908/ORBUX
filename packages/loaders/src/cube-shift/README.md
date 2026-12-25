# Cube Shift

A ball built from small cubes. Layers twist and rearrange as it works, scatter on error, and lock into one solid when done.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-cube-shift state="thinking" size="160px"></orbux-cube-shift>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
