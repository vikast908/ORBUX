import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Prism — a distinct prism structure driven by a fold motion topology. */
export const OrbuxFoldPrism = defineGeneratedLoader('orbux-fold-prism', 'fold-prism');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-prism': InstanceType<typeof OrbuxFoldPrism>;
  }
}
