import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Signal — a distinct signal structure driven by a drift motion topology. */
export const OrbuxDriftSignal = defineGeneratedLoader('orbux-drift-signal', 'drift-signal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-signal': InstanceType<typeof OrbuxDriftSignal>;
  }
}
