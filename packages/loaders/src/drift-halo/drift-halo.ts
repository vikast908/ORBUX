import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Halo — a distinct halo structure driven by a drift motion topology. */
export const OrbuxDriftHalo = defineGeneratedLoader('orbux-drift-halo', 'drift-halo');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-halo': InstanceType<typeof OrbuxDriftHalo>;
  }
}
