# Neural Nodes

A small network graph with pulses of light traveling along its edges. Pulse rate and speed rise with
activity; the graph glows green on `done` and flickers red on `error`.

- **Tier:** Canvas 2D · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Best for:** a "reasoning" indicator with a technical, connected feel

```html
<orbux-neural-nodes state="thinking" size="140px"></orbux-neural-nodes>
```

### Theming

| Custom property        | Purpose                       |
| ---------------------- | ----------------------------- |
| `--orbux-color`        | Nodes & edges                 |
| `--orbux-color-2`      | Traveling pulses              |
| `--orbux-color-success` / `--orbux-color-error` | `done` / `error` color        |

Auto-pauses offscreen; renders a static frame under `prefers-reduced-motion`.
