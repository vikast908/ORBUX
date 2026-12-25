# Thought Knot

A tangled loop of glass that twists while thinking, carries light while streaming, and unties into a plain ring when done.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-thought-knot state="thinking" size="160px"></orbux-thought-knot>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
