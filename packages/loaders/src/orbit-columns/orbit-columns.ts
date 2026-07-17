import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Columns — a distinct columns structure driven by a orbit motion topology. */
export const OrbuxOrbitColumns = defineGeneratedLoader('orbux-orbit-columns', 'orbit-columns');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-columns': InstanceType<typeof OrbuxOrbitColumns>;
  }
}
