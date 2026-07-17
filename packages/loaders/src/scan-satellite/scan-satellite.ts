import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Satellite — a distinct satellite structure driven by a scan motion topology. */
export const OrbuxScanSatellite = defineGeneratedLoader('orbux-scan-satellite', 'scan-satellite');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-satellite': InstanceType<typeof OrbuxScanSatellite>;
  }
}
