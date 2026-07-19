# Wave Bars

Five equalizer bars bouncing in a wave. Tall and fast while streaming, calm while idle, flattened to
an even green baseline on done, jagged red on error.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported

```html
<orbux-wave-bars state="streaming"></orbux-wave-bars>
```

### Theming

| Custom property        | Purpose                    |
| ---------------------- | -------------------------- |
| `--orbux-size`         | Square size (default 48px) |
| `--orbux-color`        | Bar base color             |
| `--orbux-color-2`      | Bar top gradient color     |
| `--orbux-color-success` / `--orbux-color-error` | `done` / `error` color     |

Respects `prefers-reduced-motion` and auto-pauses when offscreen.
