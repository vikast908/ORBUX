# Aurora Orb

Aurora curtains floating inside a clear glass sphere, so the page shows through. Their height, drift,
and color follow the state; supports a `progress` ring.
Built on the shared `ShaderElement` base with a fragment shader and a small `paint()` method.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported
- **Best for:** hero / block placement; a calmer, more organic alternative to Pulse Orb
- **Fallback:** animated CSS gradient orb when WebGL is unavailable

```html
<orbux-aurora-orb state="streaming" size="160px"></orbux-aurora-orb>
```

### Theming

| Custom property   | Purpose                                          |
| ----------------- | ------------------------------------------------ |
| `--orbux-size`    | Square size (default 140px)                      |
| `--orbux-color`   | Primary color. Unset, each state has its own     |
| `--orbux-color-2` | Secondary color                                  |
| `speed` attribute | Animation speed (1 = default)                    |

Clamps DPR to 2, auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
