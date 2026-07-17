import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Cascade — a distinct cascade structure driven by a spiral motion topology. */
export const OrbuxSpiralCascade = defineGeneratedLoader('orbux-spiral-cascade', 'spiral-cascade');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-cascade': InstanceType<typeof OrbuxSpiralCascade>;
  }
}
