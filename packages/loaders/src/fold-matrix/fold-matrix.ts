import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Matrix — a distinct matrix structure driven by a fold motion topology. */
export const OrbuxFoldMatrix = defineGeneratedLoader('orbux-fold-matrix', 'fold-matrix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-matrix': InstanceType<typeof OrbuxFoldMatrix>;
  }
}
