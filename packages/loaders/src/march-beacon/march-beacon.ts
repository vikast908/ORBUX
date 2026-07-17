import { defineGeneratedLoader } from '../generated-loader.js';

/** March Beacon — a distinct beacon structure driven by a march motion topology. */
export const OrbuxMarchBeacon = defineGeneratedLoader('orbux-march-beacon', 'march-beacon');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-beacon': InstanceType<typeof OrbuxMarchBeacon>;
  }
}
