import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Helix — a distinct helix structure driven by a shuffle motion topology. */
export const OrbuxShuffleHelix = defineGeneratedLoader('orbux-shuffle-helix', 'shuffle-helix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-helix': InstanceType<typeof OrbuxShuffleHelix>;
  }
}
