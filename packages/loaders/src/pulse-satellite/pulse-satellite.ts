import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Satellite — a distinct satellite structure driven by a pulse motion topology. */
export const OrbuxPulseSatellite = defineGeneratedLoader(
  'orbux-pulse-satellite',
  'pulse-satellite',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-satellite': InstanceType<typeof OrbuxPulseSatellite>;
  }
}
