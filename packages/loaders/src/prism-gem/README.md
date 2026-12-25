# Prism Gem

A cut stone that refracts and splits light. Facets fire in turn for tool calls, and only its edges remain while waiting.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-prism-gem state="thinking" size="160px"></orbux-prism-gem>
```

Rays refract in and bounce between real facets before leaving as separate colors.

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
