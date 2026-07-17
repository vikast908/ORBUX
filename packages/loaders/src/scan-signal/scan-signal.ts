import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Signal — a distinct signal structure driven by a scan motion topology. */
export const OrbuxScanSignal = defineGeneratedLoader('orbux-scan-signal', 'scan-signal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-signal': InstanceType<typeof OrbuxScanSignal>;
  }
}
