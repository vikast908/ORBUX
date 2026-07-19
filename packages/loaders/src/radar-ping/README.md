# Radar Ping

Concentric rings expanding outward from a bright core, like a sonar ping. Pings faster and more
often while streaming, calms to a steady green core on done, and goes irregular red on error.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported

```html
<orbux-radar-ping state="thinking"></orbux-radar-ping>
```

### Theming

| Custom property        | Purpose                    |
| ---------------------- | -------------------------- |
| `--orbux-size`         | Square size (default 48px) |
| `--orbux-color`        | Ring + core color          |
| `--orbux-color-2`      | Core highlight color       |
| `--orbux-color-success` / `--orbux-color-error` | `done` / `error` color     |

Respects `prefers-reduced-motion` and auto-pauses when offscreen.
