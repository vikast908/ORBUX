# Orbit Ring

A thin ring with a satellite dot orbiting a glowing core. Mechanical and precise — it tightens and
speeds up while calling a tool, leaves a faint comet arc while streaming, and parks (green) on done.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@orbux/core`)
- **Progress:** not supported

```html
<orbux-orbit-ring state="tool-calling"></orbux-orbit-ring>
```

### Theming

| Custom property        | Purpose                    |
| ---------------------- | -------------------------- |
| `--orbux-size`         | Square size (default 48px) |
| `--orbux-color`        | Ring + core color          |
| `--orbux-color-2`      | Satellite color            |
| `--orbux-color-success` / `--orbux-color-error` | `done` / `error` color     |

Respects `prefers-reduced-motion` and auto-pauses when offscreen.
