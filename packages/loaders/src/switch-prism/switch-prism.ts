import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Prism — a distinct prism structure driven by a switch motion topology. */
export const OrbuxSwitchPrism = defineGeneratedLoader('orbux-switch-prism', 'switch-prism');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-prism': InstanceType<typeof OrbuxSwitchPrism>;
  }
}
