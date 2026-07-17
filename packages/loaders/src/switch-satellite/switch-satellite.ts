import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Satellite — a distinct satellite structure driven by a switch motion topology. */
export const OrbuxSwitchSatellite = defineGeneratedLoader(
  'orbux-switch-satellite',
  'switch-satellite',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-satellite': InstanceType<typeof OrbuxSwitchSatellite>;
  }
}
