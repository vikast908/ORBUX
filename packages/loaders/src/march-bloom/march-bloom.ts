import { defineGeneratedLoader } from '../generated-loader.js';

/** March Bloom — a distinct bloom structure driven by a march motion topology. */
export const OrbuxMarchBloom = defineGeneratedLoader('orbux-march-bloom', 'march-bloom');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-bloom': InstanceType<typeof OrbuxMarchBloom>;
  }
}
