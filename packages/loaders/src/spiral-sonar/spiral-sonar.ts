import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Sonar — a distinct sonar structure driven by a spiral motion topology. */
export const OrbuxSpiralSonar = defineGeneratedLoader('orbux-spiral-sonar', 'spiral-sonar');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-sonar': InstanceType<typeof OrbuxSpiralSonar>;
  }
}
