import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Filament — a distinct filament structure driven by a orbit motion topology. */
export const OrbuxOrbitFilament = defineGeneratedLoader('orbux-orbit-filament', 'orbit-filament');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-filament': InstanceType<typeof OrbuxOrbitFilament>;
  }
}
