import { defineGeneratedLoader } from '../generated-loader.js';

/** March Satellite — a distinct satellite structure driven by a march motion topology. */
export const OrbuxMarchSatellite = defineGeneratedLoader(
  'orbux-march-satellite',
  'march-satellite',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-satellite': InstanceType<typeof OrbuxMarchSatellite>;
  }
}
