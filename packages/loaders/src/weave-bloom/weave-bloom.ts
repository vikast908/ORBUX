import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Bloom — a distinct bloom structure driven by a weave motion topology. */
export const OrbuxWeaveBloom = defineGeneratedLoader('orbux-weave-bloom', 'weave-bloom');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-bloom': InstanceType<typeof OrbuxWeaveBloom>;
  }
}
