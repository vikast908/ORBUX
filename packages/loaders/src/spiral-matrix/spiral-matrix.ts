import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Matrix — a distinct matrix structure driven by a spiral motion topology. */
export const OrbuxSpiralMatrix = defineGeneratedLoader('orbux-spiral-matrix', 'spiral-matrix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-matrix': InstanceType<typeof OrbuxSpiralMatrix>;
  }
}
