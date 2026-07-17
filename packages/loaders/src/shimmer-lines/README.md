# Shimmer Lines

Three skeleton text lines with a diagonal highlight sweeping across them — the classic
"generating a response" content-loading look. Sweeps fast while streaming, slow while thinking, and
settles to a solid tint on done / error.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@orbux/core`)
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
