import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Cascade — a distinct cascade structure driven by a switch motion topology. */
export const OrbuxSwitchCascade = defineGeneratedLoader('orbux-switch-cascade', 'switch-cascade');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-cascade': InstanceType<typeof OrbuxSwitchCascade>;
  }
}
