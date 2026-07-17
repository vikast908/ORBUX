import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Vortex — a distinct vortex structure driven by a weave motion topology. */
export const OrbuxWeaveVortex = defineGeneratedLoader('orbux-weave-vortex', 'weave-vortex');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-vortex': InstanceType<typeof OrbuxWeaveVortex>;
  }
}
