# Liquid Metal

A reflective, chrome-like orb with sharp specular streaks that ripple with activity. Tinted by your
theme colors; supports a `progress` ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported
- **Fallback:** CSS gradient orb when WebGL is unavailable

```html
<orbux-liquid-metal state="thinking" size="160px"></orbux-liquid-metal>
```

Themed via `--orbux-color` / `--orbux-color-2` (active states; `done`/`error` stay semantic).
Clamps DPR to 2, auto-pauses offscreen, static frame under `prefers-reduced-motion`.
