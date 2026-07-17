import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Portal — a distinct portal structure driven by a fold motion topology. */
export const OrbuxFoldPortal = defineGeneratedLoader('orbux-fold-portal', 'fold-portal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-portal': InstanceType<typeof OrbuxFoldPortal>;
  }
}
