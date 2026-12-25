# Pulse Orb

The signature OrbUX visual: a glass sphere filled with glowing filaments. They swirl while thinking,
run sideways while streaming, turn into geared rings for tool calls, and settle when done. It uses raw
WebGL with no third-party library.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported (`progress` draws a ring)
- **Best for:** hero / block placement, a central "the agent is alive" focal point
- **Fallback:** degrades to an animated CSS gradient orb where WebGL is unavailable

```html
<orbux-pulse-orb state="thinking" size="160px"></orbux-pulse-orb>
```

```js
const orb = document.querySelector('orbux-pulse-orb');
orb.state = 'streaming'; // color and motion ease to the new state
orb.progress = 0.6;      // optional ring
```

### Theming

| Custom property   | Purpose                                                        |
| ----------------- | ------------------------------------------------------------- |
| `--orbux-size`    | Square size (default `140px`)                                 |
| `--orbux-color`   | Primary color. Unset, each state uses its own palette         |
| `--orbux-color-2` | Secondary color                                               |
| `speed` attribute | Animation speed (1 = default)                                 |

### Performance

Clamps device-pixel-ratio to 2, caps the rendered size at 800,000 pixels, pauses when offscreen or the tab is hidden, and renders a single
static frame under `prefers-reduced-motion`.
