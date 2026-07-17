import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Beads — a distinct beads structure driven by a scan motion topology. */
export const OrbuxScanBeads = defineGeneratedLoader('orbux-scan-beads', 'scan-beads');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-beads': InstanceType<typeof OrbuxScanBeads>;
  }
}
