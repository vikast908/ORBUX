import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Bloom — a distinct bloom structure driven by a scan motion topology. */
export const OrbuxScanBloom = defineGeneratedLoader('orbux-scan-bloom', 'scan-bloom');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-bloom': InstanceType<typeof OrbuxScanBloom>;
  }
}
