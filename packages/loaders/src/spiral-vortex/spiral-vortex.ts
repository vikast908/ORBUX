import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Vortex — a distinct vortex structure driven by a spiral motion topology. */
export const OrbuxSpiralVortex = defineGeneratedLoader('orbux-spiral-vortex', 'spiral-vortex');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-vortex': InstanceType<typeof OrbuxSpiralVortex>;
  }
}
