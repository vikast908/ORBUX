import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Cascade — a distinct cascade structure driven by a scan motion topology. */
export const OrbuxScanCascade = defineGeneratedLoader('orbux-scan-cascade', 'scan-cascade');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-cascade': InstanceType<typeof OrbuxScanCascade>;
  }
}
