import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Portal — a distinct portal structure driven by a scan motion topology. */
export const OrbuxScanPortal = defineGeneratedLoader('orbux-scan-portal', 'scan-portal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-portal': InstanceType<typeof OrbuxScanPortal>;
  }
}
