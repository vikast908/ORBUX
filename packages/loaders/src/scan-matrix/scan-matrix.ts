import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Matrix — a distinct matrix structure driven by a scan motion topology. */
export const OrbuxScanMatrix = defineGeneratedLoader('orbux-scan-matrix', 'scan-matrix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-matrix': InstanceType<typeof OrbuxScanMatrix>;
  }
}
