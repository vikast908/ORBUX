import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Vortex — a distinct vortex structure driven by a drift motion topology. */
export const OrbuxDriftVortex = defineGeneratedLoader('orbux-drift-vortex', 'drift-vortex');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-vortex': InstanceType<typeof OrbuxDriftVortex>;
  }
}
