# Event Horizon

A black hole bending light from its own disk. Matter streams inward, clumps for tool calls, or fades to a ring while waiting.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-event-horizon state="thinking" size="160px"></orbux-event-horizon>
```

Light paths are integrated per pixel, so this is the most GPU-heavy orb. Prefer one at a time.

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
