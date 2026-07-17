import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Vortex — a distinct vortex structure driven by a fold motion topology. */
export const OrbuxFoldVortex = defineGeneratedLoader('orbux-fold-vortex', 'fold-vortex');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-vortex': InstanceType<typeof OrbuxFoldVortex>;
  }
}
