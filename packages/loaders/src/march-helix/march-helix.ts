import { defineGeneratedLoader } from '../generated-loader.js';

/** March Helix — a distinct helix structure driven by a march motion topology. */
export const OrbuxMarchHelix = defineGeneratedLoader('orbux-march-helix', 'march-helix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-helix': InstanceType<typeof OrbuxMarchHelix>;
  }
}
