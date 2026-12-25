# Energy Core

A small boiling star. Its corona streams, throws satellites for tool calls, eclipses while waiting,
and flares red on `error`. Supports a `progress` ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported
- **Fallback:** CSS radial gradient when WebGL is unavailable

```html
<orbux-energy-core state="streaming" size="160px"></orbux-energy-core>
```

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic).
Clamps DPR to 2, auto-pauses offscreen.
