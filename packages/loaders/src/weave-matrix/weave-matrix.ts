import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Matrix — a distinct matrix structure driven by a weave motion topology. */
export const OrbuxWeaveMatrix = defineGeneratedLoader('orbux-weave-matrix', 'weave-matrix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-matrix': InstanceType<typeof OrbuxWeaveMatrix>;
  }
}
