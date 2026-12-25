# Plasma Field

Folds of lit silk under a round lens. The folds drift, stream, band, or open into a ring depending on
the state. Works as a compact loader or a decorative accent.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Placement:** block, inline
- **Fallback:** CSS radial gradient when WebGL is unavailable

```html
<orbux-plasma-field state="streaming" size="120px"></orbux-plasma-field>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states. Clamps DPR to 2, auto-pauses offscreen.
