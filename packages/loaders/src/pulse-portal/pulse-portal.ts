import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Portal — a distinct portal structure driven by a pulse motion topology. */
export const OrbuxPulsePortal = defineGeneratedLoader('orbux-pulse-portal', 'pulse-portal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-portal': InstanceType<typeof OrbuxPulsePortal>;
  }
}
