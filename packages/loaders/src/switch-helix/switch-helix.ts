import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Helix — a distinct helix structure driven by a switch motion topology. */
export const OrbuxSwitchHelix = defineGeneratedLoader('orbux-switch-helix', 'switch-helix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-helix': InstanceType<typeof OrbuxSwitchHelix>;
  }
}
