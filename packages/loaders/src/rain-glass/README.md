# Rain Glass

Drops running down misted glass. Rain follows the speed of the text, turns to a slanting storm on error, and clears when done; supports a progress ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported, as a ring
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-rain-glass state="thinking" size="160px"></orbux-rain-glass>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
