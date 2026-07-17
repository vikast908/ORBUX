import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Beads — a distinct beads structure driven by a fold motion topology. */
export const OrbuxFoldBeads = defineGeneratedLoader('orbux-fold-beads', 'fold-beads');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-beads': InstanceType<typeof OrbuxFoldBeads>;
  }
}
