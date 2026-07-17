import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Columns — a distinct columns structure driven by a scan motion topology. */
export const OrbuxScanColumns = defineGeneratedLoader('orbux-scan-columns', 'scan-columns');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-columns': InstanceType<typeof OrbuxScanColumns>;
  }
}
