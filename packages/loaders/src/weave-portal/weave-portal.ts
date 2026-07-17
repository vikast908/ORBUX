import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Portal — a distinct portal structure driven by a weave motion topology. */
export const OrbuxWeavePortal = defineGeneratedLoader('orbux-weave-portal', 'weave-portal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-portal': InstanceType<typeof OrbuxWeavePortal>;
  }
}
