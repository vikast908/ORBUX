import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Vortex — a distinct vortex structure driven by a shuffle motion topology. */
export const OrbuxShuffleVortex = defineGeneratedLoader('orbux-shuffle-vortex', 'shuffle-vortex');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-vortex': InstanceType<typeof OrbuxShuffleVortex>;
  }
}
