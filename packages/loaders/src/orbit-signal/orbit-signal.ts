import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Signal — a distinct signal structure driven by a orbit motion topology. */
export const OrbuxOrbitSignal = defineGeneratedLoader('orbux-orbit-signal', 'orbit-signal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-signal': InstanceType<typeof OrbuxOrbitSignal>;
  }
}
