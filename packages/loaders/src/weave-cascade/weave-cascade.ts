import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Cascade — a distinct cascade structure driven by a weave motion topology. */
export const OrbuxWeaveCascade = defineGeneratedLoader('orbux-weave-cascade', 'weave-cascade');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-cascade': InstanceType<typeof OrbuxWeaveCascade>;
  }
}
