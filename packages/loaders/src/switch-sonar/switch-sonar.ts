import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Sonar — a distinct sonar structure driven by a switch motion topology. */
export const OrbuxSwitchSonar = defineGeneratedLoader('orbux-switch-sonar', 'switch-sonar');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-sonar': InstanceType<typeof OrbuxSwitchSonar>;
  }
}
