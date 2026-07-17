import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Portal — a distinct portal structure driven by a spiral motion topology. */
export const OrbuxSpiralPortal = defineGeneratedLoader('orbux-spiral-portal', 'spiral-portal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-portal': InstanceType<typeof OrbuxSpiralPortal>;
  }
}
