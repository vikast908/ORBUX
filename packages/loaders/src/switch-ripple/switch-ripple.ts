import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Ripple — a distinct ripple structure driven by a switch motion topology. */
export const OrbuxSwitchRipple = defineGeneratedLoader('orbux-switch-ripple', 'switch-ripple');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-ripple': InstanceType<typeof OrbuxSwitchRipple>;
  }
}
