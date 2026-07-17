import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Columns — a distinct columns structure driven by a fold motion topology. */
export const OrbuxFoldColumns = defineGeneratedLoader('orbux-fold-columns', 'fold-columns');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-columns': InstanceType<typeof OrbuxFoldColumns>;
  }
}
