import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Sonar — a distinct sonar structure driven by a orbit motion topology. */
export const OrbuxOrbitSonar = defineGeneratedLoader('orbux-orbit-sonar', 'orbit-sonar');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-sonar': InstanceType<typeof OrbuxOrbitSonar>;
  }
}
