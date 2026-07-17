import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Columns — a distinct columns structure driven by a switch motion topology. */
export const OrbuxSwitchColumns = defineGeneratedLoader('orbux-switch-columns', 'switch-columns');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-columns': InstanceType<typeof OrbuxSwitchColumns>;
  }
}
