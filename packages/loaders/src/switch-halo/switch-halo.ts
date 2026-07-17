import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Halo — a distinct halo structure driven by a switch motion topology. */
export const OrbuxSwitchHalo = defineGeneratedLoader('orbux-switch-halo', 'switch-halo');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-halo': InstanceType<typeof OrbuxSwitchHalo>;
  }
}
