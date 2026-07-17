import { defineGeneratedLoader } from '../generated-loader.js';

/** March Vortex — a distinct vortex structure driven by a march motion topology. */
export const OrbuxMarchVortex = defineGeneratedLoader('orbux-march-vortex', 'march-vortex');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-vortex': InstanceType<typeof OrbuxMarchVortex>;
  }
}
