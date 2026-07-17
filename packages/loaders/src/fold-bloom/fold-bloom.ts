import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Bloom — a distinct bloom structure driven by a fold motion topology. */
export const OrbuxFoldBloom = defineGeneratedLoader('orbux-fold-bloom', 'fold-bloom');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-bloom': InstanceType<typeof OrbuxFoldBloom>;
  }
}
