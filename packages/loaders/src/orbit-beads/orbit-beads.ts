import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Beads — a distinct beads structure driven by a orbit motion topology. */
export const OrbuxOrbitBeads = defineGeneratedLoader('orbux-orbit-beads', 'orbit-beads');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-beads': InstanceType<typeof OrbuxOrbitBeads>;
  }
}
