import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Beads — a distinct beads structure driven by a drift motion topology. */
export const OrbuxDriftBeads = defineGeneratedLoader('orbux-drift-beads', 'drift-beads');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-beads': InstanceType<typeof OrbuxDriftBeads>;
  }
}
