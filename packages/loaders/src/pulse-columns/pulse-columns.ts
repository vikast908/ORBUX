import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Columns — a distinct columns structure driven by a pulse motion topology. */
export const OrbuxPulseColumns = defineGeneratedLoader('orbux-pulse-columns', 'pulse-columns');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-columns': InstanceType<typeof OrbuxPulseColumns>;
  }
}
