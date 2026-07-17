import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Prism — a distinct prism structure driven by a scan motion topology. */
export const OrbuxScanPrism = defineGeneratedLoader('orbux-scan-prism', 'scan-prism');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-prism': InstanceType<typeof OrbuxScanPrism>;
  }
}
