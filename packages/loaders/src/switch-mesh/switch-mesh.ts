import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Mesh — a distinct mesh structure driven by a switch motion topology. */
export const OrbuxSwitchMesh = defineGeneratedLoader('orbux-switch-mesh', 'switch-mesh');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-mesh': InstanceType<typeof OrbuxSwitchMesh>;
  }
}
