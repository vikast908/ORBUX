import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Ripple — a distinct ripple structure driven by a shuffle motion topology. */
export const OrbuxShuffleRipple = defineGeneratedLoader('orbux-shuffle-ripple', 'shuffle-ripple');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-ripple': InstanceType<typeof OrbuxShuffleRipple>;
  }
}
