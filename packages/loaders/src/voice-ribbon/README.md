# Voice Ribbon

Strands of sound crossing a clear glass shell. They swell with `pulse()`, stream one way, or flatten while waiting; supports a progress ring.

- **Tier:** WebGL · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** supported
- **Fallback:** CSS gradient when WebGL is unavailable

```html
<orbux-voice-ribbon state="thinking" size="160px"></orbux-voice-ribbon>
```

Call `pulse()` as audio or tokens arrive and the strands swell with them.

Each state has its own palette. Set `--orbux-color` / `--orbux-color-2` to use your brand colors for the
active states (`done`/`error` stay semantic). Clamps DPR to 2, caps the rendered size at 800,000 pixels,
auto-pauses offscreen, and renders a static frame under `prefers-reduced-motion`.
