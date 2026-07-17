import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Prism — a distinct prism structure driven by a spiral motion topology. */
export const OrbuxSpiralPrism = defineGeneratedLoader('orbux-spiral-prism', 'spiral-prism');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-prism': InstanceType<typeof OrbuxSpiralPrism>;
  }
}
