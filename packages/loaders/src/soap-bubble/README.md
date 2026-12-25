# Soap Bubble

A clear bubble with colour in its film, which swirls, streams, tiles, thins, or tears with the agent state; supports a progress ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-soap-bubble state="thinking" size="160px"></orbux-soap-bubble>
```

The inside is empty: whatever is behind the element shows through.

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
