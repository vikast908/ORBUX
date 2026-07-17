import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Sonar — a distinct sonar structure driven by a shuffle motion topology. */
export const OrbuxShuffleSonar = defineGeneratedLoader('orbux-shuffle-sonar', 'shuffle-sonar');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-sonar': InstanceType<typeof OrbuxShuffleSonar>;
  }
}
