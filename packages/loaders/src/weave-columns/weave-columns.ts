import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Columns — a distinct columns structure driven by a weave motion topology. */
export const OrbuxWeaveColumns = defineGeneratedLoader('orbux-weave-columns', 'weave-columns');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-columns': InstanceType<typeof OrbuxWeaveColumns>;
  }
}
