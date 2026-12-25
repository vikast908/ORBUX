# Ink Drop

Pigment blooming in clear water, with no shell or background. It trails, puffs, thins to a ring, or splashes with the agent state; supports a progress ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-ink-drop state="thinking" size="160px"></orbux-ink-drop>
```

There is no outline at all, so it sits on any page color.

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
