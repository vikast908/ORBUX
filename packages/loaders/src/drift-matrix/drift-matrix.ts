import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Matrix — a distinct matrix structure driven by a drift motion topology. */
export const OrbuxDriftMatrix = defineGeneratedLoader('orbux-drift-matrix', 'drift-matrix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-matrix': InstanceType<typeof OrbuxDriftMatrix>;
  }
}
