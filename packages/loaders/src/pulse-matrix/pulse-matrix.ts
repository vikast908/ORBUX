import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Matrix — a distinct matrix structure driven by a pulse motion topology. */
export const OrbuxPulseMatrix = defineGeneratedLoader('orbux-pulse-matrix', 'pulse-matrix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-matrix': InstanceType<typeof OrbuxPulseMatrix>;
  }
}
