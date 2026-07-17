import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Helix — a distinct helix structure driven by a spiral motion topology. */
export const OrbuxSpiralHelix = defineGeneratedLoader('orbux-spiral-helix', 'spiral-helix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-helix': InstanceType<typeof OrbuxSpiralHelix>;
  }
}
