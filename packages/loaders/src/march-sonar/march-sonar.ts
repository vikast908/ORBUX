import { defineGeneratedLoader } from '../generated-loader.js';

/** March Sonar — a distinct sonar structure driven by a march motion topology. */
export const OrbuxMarchSonar = defineGeneratedLoader('orbux-march-sonar', 'march-sonar');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-sonar': InstanceType<typeof OrbuxMarchSonar>;
  }
}
