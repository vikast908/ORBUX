import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Satellite — a distinct satellite structure driven by a drift motion topology. */
export const OrbuxDriftSatellite = defineGeneratedLoader(
  'orbux-drift-satellite',
  'drift-satellite',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-satellite': InstanceType<typeof OrbuxDriftSatellite>;
  }
}
