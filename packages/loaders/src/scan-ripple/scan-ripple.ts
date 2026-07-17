import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Ripple — a distinct ripple structure driven by a scan motion topology. */
export const OrbuxScanRipple = defineGeneratedLoader('orbux-scan-ripple', 'scan-ripple');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-ripple': InstanceType<typeof OrbuxScanRipple>;
  }
}
