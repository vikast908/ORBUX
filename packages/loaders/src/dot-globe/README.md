# Dot Globe

A globe made only of points, with waves of dot size that travel, gear, pulse, or scatter with the agent state; supports a progress ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-dot-globe state="thinking" size="160px"></orbux-dot-globe>
```

The number of rows drops at small sizes, so it stays crisp in a chat avatar.

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
