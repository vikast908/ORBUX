import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Beacon — a distinct beacon structure driven by a spiral motion topology. */
export const OrbuxSpiralBeacon = defineGeneratedLoader('orbux-spiral-beacon', 'spiral-beacon');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-beacon': InstanceType<typeof OrbuxSpiralBeacon>;
  }
}
