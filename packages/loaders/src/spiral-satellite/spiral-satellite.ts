import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Satellite — a distinct satellite structure driven by a spiral motion topology. */
export const OrbuxSpiralSatellite = defineGeneratedLoader(
  'orbux-spiral-satellite',
  'spiral-satellite',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-satellite': InstanceType<typeof OrbuxSpiralSatellite>;
  }
}
