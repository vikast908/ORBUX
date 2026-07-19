# Typing Caret

A blinking caret followed by three cascading dots. It remains steady while streaming, slows while
thinking, resolves to a green check on `done`, and becomes red on `error`.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@vikast908/core`)
- **Progress:** not supported
- **Best for:** inline placement inside a chat message

```html
Assistant <orbux-typing-caret state="streaming" size="40px"></orbux-typing-caret>
```

Themed via `--orbux-color`, `--orbux-color-2`, `--orbux-color-success` / `--orbux-color-error`. Respects
`prefers-reduced-motion` and auto-pauses offscreen.
