import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Helix — a distinct helix structure driven by a orbit motion topology. */
export const OrbuxOrbitHelix = defineGeneratedLoader('orbux-orbit-helix', 'orbit-helix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-helix': InstanceType<typeof OrbuxOrbitHelix>;
  }
}
