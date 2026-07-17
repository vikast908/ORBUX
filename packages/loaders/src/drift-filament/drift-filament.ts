import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Filament — a distinct filament structure driven by a drift motion topology. */
export const OrbuxDriftFilament = defineGeneratedLoader('orbux-drift-filament', 'drift-filament');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-filament': InstanceType<typeof OrbuxDriftFilament>;
  }
}
