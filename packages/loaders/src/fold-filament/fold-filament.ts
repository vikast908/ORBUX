import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Filament — a distinct filament structure driven by a fold motion topology. */
export const OrbuxFoldFilament = defineGeneratedLoader('orbux-fold-filament', 'fold-filament');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-filament': InstanceType<typeof OrbuxFoldFilament>;
  }
}
