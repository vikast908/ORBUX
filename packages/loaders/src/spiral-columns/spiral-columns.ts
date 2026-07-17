import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Columns — a distinct columns structure driven by a spiral motion topology. */
export const OrbuxSpiralColumns = defineGeneratedLoader('orbux-spiral-columns', 'spiral-columns');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-columns': InstanceType<typeof OrbuxSpiralColumns>;
  }
}
