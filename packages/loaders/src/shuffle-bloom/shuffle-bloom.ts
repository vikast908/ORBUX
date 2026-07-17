import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Bloom — a distinct bloom structure driven by a shuffle motion topology. */
export const OrbuxShuffleBloom = defineGeneratedLoader('orbux-shuffle-bloom', 'shuffle-bloom');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-bloom': InstanceType<typeof OrbuxShuffleBloom>;
  }
}
