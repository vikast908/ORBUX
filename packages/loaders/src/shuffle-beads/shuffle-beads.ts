import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Beads — a distinct beads structure driven by a shuffle motion topology. */
export const OrbuxShuffleBeads = defineGeneratedLoader('orbux-shuffle-beads', 'shuffle-beads');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-beads': InstanceType<typeof OrbuxShuffleBeads>;
  }
}
