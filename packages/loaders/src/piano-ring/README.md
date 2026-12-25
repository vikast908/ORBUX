# Piano Ring

Piano keys bent into a circle. Keys press and glow with speech, a chord marks each tool, notes clash on error, and a final chord holds when done; supports a progress ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported, as a ring
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-piano-ring state="thinking" size="160px"></orbux-piano-ring>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
