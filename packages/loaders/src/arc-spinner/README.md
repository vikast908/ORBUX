# Arc Spinner

A rotating conic-gradient ring. Indeterminate by default; set `progress` (0 to 1) and it becomes a
determinate arc filled to that fraction. Full green ring on done, red on error.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported

```html
<orbux-arc-spinner state="thinking"></orbux-arc-spinner>

<!-- determinate -->
<orbux-arc-spinner progress="0.65"></orbux-arc-spinner>
```

```js
document.querySelector('orbux-arc-spinner').progress = 0.8;
```

### Theming

| Custom property        | Purpose                    |
| ---------------------- | -------------------------- |
| `--orbux-size`         | Square size (default 48px) |
| `--orbux-color`        | Track / arc base color     |
| `--orbux-color-2`      | Arc leading color          |
| `--orbux-color-success` / `--orbux-color-error` | `done` / `error` color     |

Respects `prefers-reduced-motion` and auto-pauses when offscreen.
