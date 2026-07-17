import { defineGeneratedLoader } from '../generated-loader.js';

/** March Ripple — a distinct ripple structure driven by a march motion topology. */
export const OrbuxMarchRipple = defineGeneratedLoader('orbux-march-ripple', 'march-ripple');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-ripple': InstanceType<typeof OrbuxMarchRipple>;
  }
}
