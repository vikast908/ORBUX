import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Bloom — a distinct bloom structure driven by a orbit motion topology. */
export const OrbuxOrbitBloom = defineGeneratedLoader('orbux-orbit-bloom', 'orbit-bloom');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-bloom': InstanceType<typeof OrbuxOrbitBloom>;
  }
}
