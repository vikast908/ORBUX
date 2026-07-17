import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Halo — a distinct halo structure driven by a weave motion topology. */
export const OrbuxWeaveHalo = defineGeneratedLoader('orbux-weave-halo', 'weave-halo');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-halo': InstanceType<typeof OrbuxWeaveHalo>;
  }
}
