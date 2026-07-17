import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Signal — a distinct signal structure driven by a shuffle motion topology. */
export const OrbuxShuffleSignal = defineGeneratedLoader('orbux-shuffle-signal', 'shuffle-signal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-signal': InstanceType<typeof OrbuxShuffleSignal>;
  }
}
