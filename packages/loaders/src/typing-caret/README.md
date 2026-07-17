# Typing Caret

A chat-style "assistant is typing" indicator: a blinking caret followed by three cascading dots.
Steady while streaming, calmer while thinking, resolving to a green check on `done`, red on `error`.

- **Tier:** CSS/SVG · **Dependencies:** none (extends `@orbux/core`)
- **Progress:** not supported
- **Best for:** inline placement inside a chat message

```html
Assistant <orbux-typing-caret state="streaming" size="40px"></orbux-typing-caret>
```

Themed via `--orbux-color`, `--orbux-color-2`, `--orbux-color-success` / `--orbux-color-error`. Respects
`prefers-reduced-motion` and auto-pauses offscreen.
