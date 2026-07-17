import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Beacon — a distinct beacon structure driven by a scan motion topology. */
export const OrbuxScanBeacon = defineGeneratedLoader('orbux-scan-beacon', 'scan-beacon');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-beacon': InstanceType<typeof OrbuxScanBeacon>;
  }
}
