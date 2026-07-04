# Pulse Orb

A glowing, fluid, GPU-rendered orb — the signature OrbUX visual. A single full-screen quad driven
by a domain-warped fbm noise shader. **Self-contained raw WebGL — no third-party library.**

- **Tier:** WebGL · **Dependencies:** none (extends `@orbux/core`)
- **Progress:** supported (`progress` draws a ring)
- **Best for:** hero / block placement, a central "the agent is alive" focal point
- **Fallback:** degrades to an animated CSS gradient orb where WebGL is unavailable

```html
<orbux-pulse-orb state="thinking" size="160px"></orbux-pulse-orb>
```

```js
const orb = document.querySelector('orbux-pulse-orb');
orb.state = 'streaming'; // color, energy and spin retarget smoothly
orb.progress = 0.6;      // optional ring
```

### Theming

| Custom property   | Purpose                                                        |
| ----------------- | ------------------------------------------------------------- |
| `--orbux-size`    | Square size (default `120px`)                                 |
| `--orbux-color`   | Primary color (active states; `done`/`error` stay semantic)   |
| `--orbux-color-2` | Secondary color                                               |
| `speed` attribute | Animation speed (1 = default)                                 |

### Performance

Clamps device-pixel-ratio to 2, pauses when offscreen or the tab is hidden, and renders a single
static frame under `prefers-reduced-motion`.
