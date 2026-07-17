import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Vortex — a distinct vortex structure driven by a orbit motion topology. */
export const OrbuxOrbitVortex = defineGeneratedLoader('orbux-orbit-vortex', 'orbit-vortex');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-vortex': InstanceType<typeof OrbuxOrbitVortex>;
  }
}
