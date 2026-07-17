import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Satellite — a distinct satellite structure driven by a orbit motion topology. */
export const OrbuxOrbitSatellite = defineGeneratedLoader(
  'orbux-orbit-satellite',
  'orbit-satellite',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-satellite': InstanceType<typeof OrbuxOrbitSatellite>;
  }
}
