import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Cascade — a distinct cascade structure driven by a pulse motion topology. */
export const OrbuxPulseCascade = defineGeneratedLoader('orbux-pulse-cascade', 'pulse-cascade');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-cascade': InstanceType<typeof OrbuxPulseCascade>;
  }
}
