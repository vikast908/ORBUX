# Sunset

The sun going down over the sea. Set progress and it sinks exactly that far; birds cross for tools, a storm rolls in on error, and stars come out when done.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported, as part of the picture
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-sunset state="thinking" size="160px" progress="0.4"></orbux-sunset>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
