import { defineGeneratedLoader } from '../generated-loader.js';

/** March Matrix — a distinct matrix structure driven by a march motion topology. */
export const OrbuxMarchMatrix = defineGeneratedLoader('orbux-march-matrix', 'march-matrix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-matrix': InstanceType<typeof OrbuxMarchMatrix>;
  }
}
