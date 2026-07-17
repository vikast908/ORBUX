import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Filament — a distinct filament structure driven by a pulse motion topology. */
export const OrbuxPulseFilament = defineGeneratedLoader('orbux-pulse-filament', 'pulse-filament');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-filament': InstanceType<typeof OrbuxPulseFilament>;
  }
}
