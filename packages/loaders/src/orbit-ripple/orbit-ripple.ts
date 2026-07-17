import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Ripple — a distinct ripple structure driven by a orbit motion topology. */
export const OrbuxOrbitRipple = defineGeneratedLoader('orbux-orbit-ripple', 'orbit-ripple');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-ripple': InstanceType<typeof OrbuxOrbitRipple>;
  }
}
