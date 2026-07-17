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
} as const;

export type OrbuxTokenName = (typeof ORBUX_TOKENS)[keyof typeof ORBUX_TOKENS];
