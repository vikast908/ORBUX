import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Bloom — a distinct bloom structure driven by a drift motion topology. */
export const OrbuxDriftBloom = defineGeneratedLoader('orbux-drift-bloom', 'drift-bloom');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-bloom': InstanceType<typeof OrbuxDriftBloom>;
  }
}
