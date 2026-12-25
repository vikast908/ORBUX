# Gyroscope

Nested metal rings around a bright core. They tumble while thinking, lock into line for each tool, level out when done, and wobble on error.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-gyroscope state="thinking" size="160px"></orbux-gyroscope>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
