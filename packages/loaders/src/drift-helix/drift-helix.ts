import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Helix — a distinct helix structure driven by a drift motion topology. */
export const OrbuxDriftHelix = defineGeneratedLoader('orbux-drift-helix', 'drift-helix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-helix': InstanceType<typeof OrbuxDriftHelix>;
  }
}
