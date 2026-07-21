/**
 * The public CSS custom properties every OrbUX loader honors.
 * Loaders read these via CSS (with sensible fallbacks), so consumers can theme
 * without a rebuild:
 *
 *   orbux-pulse-orb { --orbux-color: #6366f1; --orbux-size: 160px; }
 */
export const ORBUX_TOKENS = {
  /** Overall square size of the loader (any CSS length). */
  size: '--orbux-size',
  /** Inline size override for rectangular loaders. */
  width: '--orbux-width',
  /** Block size override for rectangular loaders. */
  height: '--orbux-height',
  /** Animation speed multiplier (number, 1 = default). Set via the `speed` attribute. */
  speed: '--orbux-speed',
  /** Primary color. */
  color: '--orbux-color',
  /** Secondary / gradient color. */
  color2: '--orbux-color-2',
  /** Success color used for `done` cues. */
  success: '--orbux-color-success',
  /** Error color used for `error` cues. */
  error: '--orbux-color-error',
  /** Neutral color used for the user-initiated `cancelled` stop cue. */
  cancelled: '--orbux-color-cancelled',
  /** Color used by determinate progress indicators. */
  progress: '--orbux-color-progress',
} as const;

export type OrbuxTokenName = (typeof ORBUX_TOKENS)[keyof typeof ORBUX_TOKENS];
