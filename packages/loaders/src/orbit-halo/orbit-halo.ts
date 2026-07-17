import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Halo — a distinct halo structure driven by a orbit motion topology. */
export const OrbuxOrbitHalo = defineGeneratedLoader('orbux-orbit-halo', 'orbit-halo');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-halo': InstanceType<typeof OrbuxOrbitHalo>;
  }
}
