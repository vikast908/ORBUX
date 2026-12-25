# Gradient Blob

Soft gel drops that merge, split, and orbit as the state changes.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Fallback:** CSS gradient orb when WebGL is unavailable

```html
<orbux-gradient-blob state="thinking" size="150px"></orbux-gradient-blob>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states. Clamps DPR to 2, auto-pauses offscreen.
