import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Ripple — a distinct ripple structure driven by a drift motion topology. */
export const OrbuxDriftRipple = defineGeneratedLoader('orbux-drift-ripple', 'drift-ripple');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-ripple': InstanceType<typeof OrbuxDriftRipple>;
  }
}
