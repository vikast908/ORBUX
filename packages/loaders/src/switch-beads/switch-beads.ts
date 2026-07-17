import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Beads — a distinct beads structure driven by a switch motion topology. */
export const OrbuxSwitchBeads = defineGeneratedLoader('orbux-switch-beads', 'switch-beads');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-beads': InstanceType<typeof OrbuxSwitchBeads>;
  }
}
