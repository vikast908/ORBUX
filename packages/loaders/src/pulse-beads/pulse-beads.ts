import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Beads — a distinct beads structure driven by a pulse motion topology. */
export const OrbuxPulseBeads = defineGeneratedLoader('orbux-pulse-beads', 'pulse-beads');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-beads': InstanceType<typeof OrbuxPulseBeads>;
  }
}
