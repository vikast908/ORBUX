import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Mesh — a distinct mesh structure driven by a orbit motion topology. */
export const OrbuxOrbitMesh = defineGeneratedLoader('orbux-orbit-mesh', 'orbit-mesh');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-mesh': InstanceType<typeof OrbuxOrbitMesh>;
  }
}
