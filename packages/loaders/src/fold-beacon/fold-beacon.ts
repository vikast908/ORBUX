import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Beacon — a distinct beacon structure driven by a fold motion topology. */
export const OrbuxFoldBeacon = defineGeneratedLoader('orbux-fold-beacon', 'fold-beacon');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-beacon': InstanceType<typeof OrbuxFoldBeacon>;
  }
}
