# Waveform Scope

An oscilloscope trace whose amplitude, frequency and shape reflect state: a gentle sine while
thinking, a busy signal while streaming, a stepped wave while calling a tool, a green flatline on
`done`, and red spikes on `error`.

- **Tier:** Canvas 2D · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Best for:** inline or wide block placement; a lively "listening / generating" signal

```html
<orbux-waveform-scope state="streaming" size="120px"></orbux-waveform-scope>
```

Themed via `--orbux-color` and `--orbux-color-success` / `--orbux-color-error` (`done`/`error`). Auto-pauses offscreen.
