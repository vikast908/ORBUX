import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Signal — a distinct signal structure driven by a fold motion topology. */
export const OrbuxFoldSignal = defineGeneratedLoader('orbux-fold-signal', 'fold-signal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-signal': InstanceType<typeof OrbuxFoldSignal>;
  }
}
