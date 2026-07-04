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
  /** Accent color, typically used for `done` / `error` cues. */
  accent: '--orbux-color-accent',
  /** Glow intensity (number 0..1) for tiers that support it. */
  glow: '--orbux-glow',
  /** Background color for full-bleed / block placements. */
  bg: '--orbux-bg',
} as const;

export type OrbuxTokenName = (typeof ORBUX_TOKENS)[keyof typeof ORBUX_TOKENS];
