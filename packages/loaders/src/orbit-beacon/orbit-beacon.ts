import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Beacon — a distinct beacon structure driven by a orbit motion topology. */
export const OrbuxOrbitBeacon = defineGeneratedLoader('orbux-orbit-beacon', 'orbit-beacon');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-beacon': InstanceType<typeof OrbuxOrbitBeacon>;
  }
}
