import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Bloom — a distinct bloom structure driven by a pulse motion topology. */
export const OrbuxPulseBloom = defineGeneratedLoader('orbux-pulse-bloom', 'pulse-bloom');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-bloom': InstanceType<typeof OrbuxPulseBloom>;
  }
}
