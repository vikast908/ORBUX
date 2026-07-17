import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Portal — a distinct portal structure driven by a orbit motion topology. */
export const OrbuxOrbitPortal = defineGeneratedLoader('orbux-orbit-portal', 'orbit-portal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-portal': InstanceType<typeof OrbuxOrbitPortal>;
  }
}
