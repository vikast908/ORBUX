import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Ripple — a distinct ripple structure driven by a spiral motion topology. */
export const OrbuxSpiralRipple = defineGeneratedLoader('orbux-spiral-ripple', 'spiral-ripple');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-ripple': InstanceType<typeof OrbuxSpiralRipple>;
  }
}
