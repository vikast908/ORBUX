import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Signal — a distinct signal structure driven by a switch motion topology. */
export const OrbuxSwitchSignal = defineGeneratedLoader('orbux-switch-signal', 'switch-signal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-signal': InstanceType<typeof OrbuxSwitchSignal>;
  }
}
