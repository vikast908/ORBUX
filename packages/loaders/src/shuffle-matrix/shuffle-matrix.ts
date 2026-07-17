import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Matrix — a distinct matrix structure driven by a shuffle motion topology. */
export const OrbuxShuffleMatrix = defineGeneratedLoader('orbux-shuffle-matrix', 'shuffle-matrix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-matrix': InstanceType<typeof OrbuxShuffleMatrix>;
  }
}
