import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Satellite — a distinct satellite structure driven by a fold motion topology. */
export const OrbuxFoldSatellite = defineGeneratedLoader('orbux-fold-satellite', 'fold-satellite');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-satellite': InstanceType<typeof OrbuxFoldSatellite>;
  }
}
