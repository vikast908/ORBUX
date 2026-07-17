import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Sonar — a distinct sonar structure driven by a scan motion topology. */
export const OrbuxScanSonar = defineGeneratedLoader('orbux-scan-sonar', 'scan-sonar');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-sonar': InstanceType<typeof OrbuxScanSonar>;
  }
}
