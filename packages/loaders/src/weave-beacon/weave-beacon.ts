import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Beacon — a distinct beacon structure driven by a weave motion topology. */
export const OrbuxWeaveBeacon = defineGeneratedLoader('orbux-weave-beacon', 'weave-beacon');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-beacon': InstanceType<typeof OrbuxWeaveBeacon>;
  }
}
