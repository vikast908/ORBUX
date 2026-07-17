import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Bloom — a distinct bloom structure driven by a spiral motion topology. */
export const OrbuxSpiralBloom = defineGeneratedLoader('orbux-spiral-bloom', 'spiral-bloom');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-bloom': InstanceType<typeof OrbuxSpiralBloom>;
  }
}
