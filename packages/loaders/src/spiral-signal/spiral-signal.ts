import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Signal — a distinct signal structure driven by a spiral motion topology. */
export const OrbuxSpiralSignal = defineGeneratedLoader('orbux-spiral-signal', 'spiral-signal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-signal': InstanceType<typeof OrbuxSpiralSignal>;
  }
}
