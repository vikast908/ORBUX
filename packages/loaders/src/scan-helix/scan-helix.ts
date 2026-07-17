import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Helix — a distinct helix structure driven by a scan motion topology. */
export const OrbuxScanHelix = defineGeneratedLoader('orbux-scan-helix', 'scan-helix');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-helix': InstanceType<typeof OrbuxScanHelix>;
  }
}
