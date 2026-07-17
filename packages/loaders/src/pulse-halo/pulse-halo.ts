import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Halo — a distinct halo structure driven by a pulse motion topology. */
export const OrbuxPulseHalo = defineGeneratedLoader('orbux-pulse-halo', 'pulse-halo');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-halo': InstanceType<typeof OrbuxPulseHalo>;
  }
}
