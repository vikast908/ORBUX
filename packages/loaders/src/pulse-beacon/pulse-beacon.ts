import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Beacon — a distinct beacon structure driven by a pulse motion topology. */
export const OrbuxPulseBeacon = defineGeneratedLoader('orbux-pulse-beacon', 'pulse-beacon');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-beacon': InstanceType<typeof OrbuxPulseBeacon>;
  }
}
