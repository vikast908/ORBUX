# Plasma Field

A full-bleed layered-sine plasma, colored by your theme and energized by state. Works as a compact
loader or, stretched wide, as a "generating…" banner or animated background.

- **Tier:** WebGL · **Dependencies:** none (extends `@orbux/core`)
- **Progress:** not supported
- **Placement:** background, block
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-plasma-field state="streaming" style="--orbux-size: 100%; block-size: 120px;"></orbux-plasma-field>
```

Themed via `--orbux-color` / `--orbux-color-2`. Clamps DPR to 2, auto-pauses offscreen.
