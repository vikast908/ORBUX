# Coffee Cup

A steaming cup seen from above. Set progress and it fills exactly that far; milk swirls while it works, coffee spills on error, and latte art appears when done.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported, as part of the picture
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-coffee-cup state="thinking" size="160px" progress="0.4"></orbux-coffee-cup>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
