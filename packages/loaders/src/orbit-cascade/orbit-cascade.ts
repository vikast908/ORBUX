import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Cascade — a distinct cascade structure driven by a orbit motion topology. */
export const OrbuxOrbitCascade = defineGeneratedLoader('orbux-orbit-cascade', 'orbit-cascade');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-cascade': InstanceType<typeof OrbuxOrbitCascade>;
  }
}
