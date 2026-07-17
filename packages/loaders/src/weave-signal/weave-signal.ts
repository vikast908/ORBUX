import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Signal — a distinct signal structure driven by a weave motion topology. */
export const OrbuxWeaveSignal = defineGeneratedLoader('orbux-weave-signal', 'weave-signal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-signal': InstanceType<typeof OrbuxWeaveSignal>;
  }
}
