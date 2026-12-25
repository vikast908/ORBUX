# Liquid Metal

A drop of liquid chrome in a studio. It churns while thinking, facets for tool calls, ripples while
waiting, and spikes on error; supports a `progress` ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported
- **Fallback:** CSS gradient orb when WebGL is unavailable

```html
<orbux-liquid-metal state="thinking" size="160px"></orbux-liquid-metal>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic).
Clamps DPR to 2, auto-pauses offscreen, static frame under `prefers-reduced-motion`.
