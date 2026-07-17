import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Halo — a distinct halo structure driven by a shuffle motion topology. */
export const OrbuxShuffleHalo = defineGeneratedLoader('orbux-shuffle-halo', 'shuffle-halo');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-halo': InstanceType<typeof OrbuxShuffleHalo>;
  }
}
