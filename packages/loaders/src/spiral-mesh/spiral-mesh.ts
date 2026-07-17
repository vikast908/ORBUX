import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Mesh — a distinct mesh structure driven by a spiral motion topology. */
export const OrbuxSpiralMesh = defineGeneratedLoader('orbux-spiral-mesh', 'spiral-mesh');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-mesh': InstanceType<typeof OrbuxSpiralMesh>;
  }
}
