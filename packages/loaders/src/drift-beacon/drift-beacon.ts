import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Beacon — a distinct beacon structure driven by a drift motion topology. */
export const OrbuxDriftBeacon = defineGeneratedLoader('orbux-drift-beacon', 'drift-beacon');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-beacon': InstanceType<typeof OrbuxDriftBeacon>;
  }
}
