# Pixel Canvas

A picture that fills in square by square. Set progress and it shows exactly how much is painted; squares scramble on error, and the picture is whole when done.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported, as part of the picture
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-pixel-canvas state="thinking" size="160px" progress="0.4"></orbux-pixel-canvas>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
