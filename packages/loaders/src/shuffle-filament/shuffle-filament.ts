import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Filament — a distinct filament structure driven by a shuffle motion topology. */
export const OrbuxShuffleFilament = defineGeneratedLoader(
  'orbux-shuffle-filament',
  'shuffle-filament',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-filament': InstanceType<typeof OrbuxShuffleFilament>;
  }
}
