import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Cascade — a distinct cascade structure driven by a fold motion topology. */
export const OrbuxFoldCascade = defineGeneratedLoader('orbux-fold-cascade', 'fold-cascade');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-cascade': InstanceType<typeof OrbuxFoldCascade>;
  }
}
