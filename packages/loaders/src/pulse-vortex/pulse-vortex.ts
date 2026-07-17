import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Vortex — a distinct vortex structure driven by a pulse motion topology. */
export const OrbuxPulseVortex = defineGeneratedLoader('orbux-pulse-vortex', 'pulse-vortex');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-vortex': InstanceType<typeof OrbuxPulseVortex>;
  }
}
