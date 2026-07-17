import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Helix — a distinct helix structure driven by a weave motion topology. */
export const OrbuxWeaveHelix = defineGeneratedLoader('orbux-weave-helix', 'weave-helix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-helix': InstanceType<typeof OrbuxWeaveHelix>;
  }
}
