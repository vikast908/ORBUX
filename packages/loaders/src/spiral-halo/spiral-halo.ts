import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Halo — a distinct halo structure driven by a spiral motion topology. */
export const OrbuxSpiralHalo = defineGeneratedLoader('orbux-spiral-halo', 'spiral-halo');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-halo': InstanceType<typeof OrbuxSpiralHalo>;
  }
}
