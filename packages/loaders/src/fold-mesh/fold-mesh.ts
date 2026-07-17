import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Mesh — a distinct mesh structure driven by a fold motion topology. */
export const OrbuxFoldMesh = defineGeneratedLoader('orbux-fold-mesh', 'fold-mesh');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-mesh': InstanceType<typeof OrbuxFoldMesh>;
  }
}
