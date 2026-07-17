/** Whether the user has requested reduced motion. Safe to call during SSR. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Subscribe to changes in the reduced-motion preference.
 * Returns an unsubscribe function. No-op (and returns a no-op) during SSR.
 */
export function onReducedMotionChange(callback: (reduced: boolean) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const handler = (): void => callback(mq.matches);
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}

/** Linear interpolation. */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Exponential interpolation with a time-based rate.
 *
 * Unlike a per-frame lerp, this produces the same result at 60 Hz and 144 Hz.
 * `rate` is the response strength per second; larger values settle faster.
 */
export function damp(current: number, target: number, rate: number, dt: number): number {
  if (dt <= 0) return current;
  return lerp(current, target, 1 - Math.exp(-Math.max(0, rate) * dt));
}

/** Deterministic, smoothly interpolated one-dimensional noise in the range -1..1. */
export function noise1D(seed: number, time: number): number {
  const start = Math.floor(time);
  const fraction = time - start;
  const smooth = fraction * fraction * (3 - 2 * fraction);
  return lerp(hashNoise(seed, start), hashNoise(seed, start + 1), smooth);
}

function hashNoise(seed: number, sample: number): number {
  const value = Math.sin(sample * 12.9898 + seed * 78.233) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

/** Clamp a number to a range. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
