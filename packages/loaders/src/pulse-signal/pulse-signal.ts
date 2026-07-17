import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Signal — a distinct signal structure driven by a pulse motion topology. */
export const OrbuxPulseSignal = defineGeneratedLoader('orbux-pulse-signal', 'pulse-signal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-signal': InstanceType<typeof OrbuxPulseSignal>;
  }
}
