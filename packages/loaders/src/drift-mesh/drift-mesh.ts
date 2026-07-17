import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Mesh — a distinct mesh structure driven by a drift motion topology. */
export const OrbuxDriftMesh = defineGeneratedLoader('orbux-drift-mesh', 'drift-mesh');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-mesh': InstanceType<typeof OrbuxDriftMesh>;
  }
}
