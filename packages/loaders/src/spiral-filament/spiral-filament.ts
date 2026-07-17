import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Filament — a distinct filament structure driven by a spiral motion topology. */
export const OrbuxSpiralFilament = defineGeneratedLoader(
  'orbux-spiral-filament',
  'spiral-filament',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-filament': InstanceType<typeof OrbuxSpiralFilament>;
  }
}
