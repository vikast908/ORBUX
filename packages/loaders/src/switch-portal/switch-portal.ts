import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Portal — a distinct portal structure driven by a switch motion topology. */
export const OrbuxSwitchPortal = defineGeneratedLoader('orbux-switch-portal', 'switch-portal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-portal': InstanceType<typeof OrbuxSwitchPortal>;
  }
}
