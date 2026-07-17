import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Portal — a distinct portal structure driven by a shuffle motion topology. */
export const OrbuxShufflePortal = defineGeneratedLoader('orbux-shuffle-portal', 'shuffle-portal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-portal': InstanceType<typeof OrbuxShufflePortal>;
  }
}
