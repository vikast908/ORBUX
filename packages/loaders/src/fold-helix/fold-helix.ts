import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Helix — a distinct helix structure driven by a fold motion topology. */
export const OrbuxFoldHelix = defineGeneratedLoader('orbux-fold-helix', 'fold-helix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-helix': InstanceType<typeof OrbuxFoldHelix>;
  }
}
