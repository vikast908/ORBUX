# Terrarium

A tiny plant under glass that grows with progress. It blooms when done, wilts on error, and rests with a dewdrop while waiting.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported, as part of the picture
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-terrarium state="thinking" size="160px" progress="0.4"></orbux-terrarium>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
