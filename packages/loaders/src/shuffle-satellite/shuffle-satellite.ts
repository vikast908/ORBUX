import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Satellite — a distinct satellite structure driven by a shuffle motion topology. */
export const OrbuxShuffleSatellite = defineGeneratedLoader(
  'orbux-shuffle-satellite',
  'shuffle-satellite',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-satellite': InstanceType<typeof OrbuxShuffleSatellite>;
  }
}
