import { defineGeneratedLoader } from '../generated-loader.js';

/** March Halo — a distinct halo structure driven by a march motion topology. */
export const OrbuxMarchHalo = defineGeneratedLoader('orbux-march-halo', 'march-halo');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-halo': InstanceType<typeof OrbuxMarchHalo>;
  }
}
