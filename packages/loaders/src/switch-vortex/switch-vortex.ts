import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Vortex — a distinct vortex structure driven by a switch motion topology. */
export const OrbuxSwitchVortex = defineGeneratedLoader('orbux-switch-vortex', 'switch-vortex');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-vortex': InstanceType<typeof OrbuxSwitchVortex>;
  }
}
