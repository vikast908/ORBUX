# Shimmer Lines

Three skeleton text lines use a diagonal highlight while work is active. The sweep speeds up while
streaming, slows while thinking, and settles to a solid tint on `done` or `error`.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported · **Placement:** block

```html
<orbux-shimmer-lines state="streaming" size="120px"></orbux-shimmer-lines>
```

### Theming

| Custom property        | Purpose                     |
| ---------------------- | --------------------------- |
| `--orbux-size`         | Square size (default 48px)  |
| `--orbux-color`        | Track (base line) color     |
| `--orbux-color-2`      | Shimmer highlight color     |
| `--orbux-color-success` / `--orbux-color-error` | `done` / `error` tint       |

Respects `prefers-reduced-motion` and auto-pauses when offscreen.
