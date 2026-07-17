import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Halo — a distinct halo structure driven by a fold motion topology. */
export const OrbuxFoldHalo = defineGeneratedLoader('orbux-fold-halo', 'fold-halo');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-halo': InstanceType<typeof OrbuxFoldHalo>;
  }
}
