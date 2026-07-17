import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Ripple — a distinct ripple structure driven by a weave motion topology. */
export const OrbuxWeaveRipple = defineGeneratedLoader('orbux-weave-ripple', 'weave-ripple');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-ripple': InstanceType<typeof OrbuxWeaveRipple>;
  }
}
