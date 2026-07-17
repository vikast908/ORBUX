import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Matrix — a distinct matrix structure driven by a switch motion topology. */
export const OrbuxSwitchMatrix = defineGeneratedLoader('orbux-switch-matrix', 'switch-matrix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-matrix': InstanceType<typeof OrbuxSwitchMatrix>;
  }
}
