import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Beacon — a distinct beacon structure driven by a switch motion topology. */
export const OrbuxSwitchBeacon = defineGeneratedLoader('orbux-switch-beacon', 'switch-beacon');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-beacon': InstanceType<typeof OrbuxSwitchBeacon>;
  }
}
