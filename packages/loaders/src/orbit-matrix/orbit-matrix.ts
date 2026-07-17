import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Matrix — a distinct matrix structure driven by a orbit motion topology. */
export const OrbuxOrbitMatrix = defineGeneratedLoader('orbux-orbit-matrix', 'orbit-matrix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-matrix': InstanceType<typeof OrbuxOrbitMatrix>;
  }
}
