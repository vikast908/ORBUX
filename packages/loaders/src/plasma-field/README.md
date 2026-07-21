# Plasma Field

A circular layered-sine plasma disc controlled by theme and state. Works as a compact loader or a
glowing decorative accent.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Placement:** block, inline
- **Fallback:** CSS radial gradient when WebGL is unavailable

```html
<orbux-plasma-field state="streaming" size="120px"></orbux-plasma-field>
```

Themed via `--orbux-color` / `--orbux-color-2`. Clamps DPR to 2, auto-pauses offscreen.
