import { defineGeneratedLoader } from '../generated-loader.js';

/** March Cascade — a distinct cascade structure driven by a march motion topology. */
export const OrbuxMarchCascade = defineGeneratedLoader('orbux-march-cascade', 'march-cascade');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-cascade': InstanceType<typeof OrbuxMarchCascade>;
  }
}
