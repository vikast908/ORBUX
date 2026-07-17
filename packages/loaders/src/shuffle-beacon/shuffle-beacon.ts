import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Beacon — a distinct beacon structure driven by a shuffle motion topology. */
export const OrbuxShuffleBeacon = defineGeneratedLoader('orbux-shuffle-beacon', 'shuffle-beacon');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-beacon': InstanceType<typeof OrbuxShuffleBeacon>;
  }
}
