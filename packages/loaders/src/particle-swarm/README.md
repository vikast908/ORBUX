# Particle Swarm

A cloud of glowing particles orbiting a core. They speed up while streaming, tighten while calling a
tool, converge into a bright point on `done`, and scatter with a shake on `error`.

- **Tier:** Canvas 2D · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Best for:** a lively block-level "the agent is working" focal point

```html
<orbux-particle-swarm state="thinking" size="140px"></orbux-particle-swarm>
```

### Theming

| Custom property        | Purpose                    |
| ---------------------- | -------------------------- |
| `--orbux-size`         | Square size (default 96px) |
| `--orbux-color`        | Primary particle color     |
| `--orbux-color-2`      | Secondary particle color   |
| `--orbux-color-success` / `--orbux-color-error` | `done` / `error` color     |

Auto-pauses offscreen; renders a single static frame under `prefers-reduced-motion`.
