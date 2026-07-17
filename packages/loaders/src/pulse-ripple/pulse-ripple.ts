import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Ripple — a distinct ripple structure driven by a pulse motion topology. */
export const OrbuxPulseRipple = defineGeneratedLoader('orbux-pulse-ripple', 'pulse-ripple');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-ripple': InstanceType<typeof OrbuxPulseRipple>;
  }
}
