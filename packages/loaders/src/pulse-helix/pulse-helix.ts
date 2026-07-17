import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Helix — a distinct helix structure driven by a pulse motion topology. */
export const OrbuxPulseHelix = defineGeneratedLoader('orbux-pulse-helix', 'pulse-helix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-helix': InstanceType<typeof OrbuxPulseHelix>;
  }
}
