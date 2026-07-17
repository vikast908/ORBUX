import { defineGeneratedLoader } from '../generated-loader.js';

/** March Mesh — a distinct mesh structure driven by a march motion topology. */
export const OrbuxMarchMesh = defineGeneratedLoader('orbux-march-mesh', 'march-mesh');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-mesh': InstanceType<typeof OrbuxMarchMesh>;
  }
}
