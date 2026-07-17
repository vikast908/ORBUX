import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Portal — a distinct portal structure driven by a drift motion topology. */
export const OrbuxDriftPortal = defineGeneratedLoader('orbux-drift-portal', 'drift-portal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-portal': InstanceType<typeof OrbuxDriftPortal>;
  }
}
