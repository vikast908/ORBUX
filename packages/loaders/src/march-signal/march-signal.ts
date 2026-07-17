import { defineGeneratedLoader } from '../generated-loader.js';

/** March Signal — a distinct signal structure driven by a march motion topology. */
export const OrbuxMarchSignal = defineGeneratedLoader('orbux-march-signal', 'march-signal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-signal': InstanceType<typeof OrbuxMarchSignal>;
  }
}
