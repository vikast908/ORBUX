# Pulse Dots

Three breathing dots — the dependable, dependency-free "thinking" indicator.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@orbux/core`)
- **Progress:** not supported
- **Best for:** inline "assistant is thinking" cues next to text

```html
<orbux-pulse-dots state="thinking"></orbux-pulse-dots>
```

```js
document.querySelector('orbux-pulse-dots').state = 'streaming';
```

### Theming

| Custom property        | Purpose                          |
| ---------------------- | -------------------------------- |
| `--orbux-size`         | Square size (default `48px`)     |
| `--orbux-color`        | Primary dot color                |
| `--orbux-color-2`      | Gradient highlight color         |
| `--orbux-color-success` / `--orbux-color-error` | `done` / `error` color           |
| `speed` attribute      | Animation speed (1 = default)    |

Respects `prefers-reduced-motion` and auto-pauses when offscreen.
