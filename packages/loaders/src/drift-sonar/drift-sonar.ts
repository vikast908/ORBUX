import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Sonar — a distinct sonar structure driven by a drift motion topology. */
export const OrbuxDriftSonar = defineGeneratedLoader('orbux-drift-sonar', 'drift-sonar');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-sonar': InstanceType<typeof OrbuxDriftSonar>;
  }
}
