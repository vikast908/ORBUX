import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Prism — a distinct prism structure driven by a weave motion topology. */
export const OrbuxWeavePrism = defineGeneratedLoader('orbux-weave-prism', 'weave-prism');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-prism': InstanceType<typeof OrbuxWeavePrism>;
  }
}
