# Murmuration

Thousands of specks flocking like birds. They swirl, sweep past in a ribbon, split into groups, perch while waiting, and form a sphere when done; supports a progress ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported, as a ring
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-murmuration state="thinking" size="160px"></orbux-murmuration>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
