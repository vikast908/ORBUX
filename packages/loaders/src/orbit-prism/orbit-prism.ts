import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Prism — a distinct prism structure driven by a orbit motion topology. */
export const OrbuxOrbitPrism = defineGeneratedLoader('orbux-orbit-prism', 'orbit-prism');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-prism': InstanceType<typeof OrbuxOrbitPrism>;
  }
}
