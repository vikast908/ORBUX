import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Beads — a distinct beads structure driven by a spiral motion topology. */
export const OrbuxSpiralBeads = defineGeneratedLoader('orbux-spiral-beads', 'spiral-beads');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-beads': InstanceType<typeof OrbuxSpiralBeads>;
  }
}
