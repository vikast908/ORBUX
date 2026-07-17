import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Vortex — a distinct vortex structure driven by a scan motion topology. */
export const OrbuxScanVortex = defineGeneratedLoader('orbux-scan-vortex', 'scan-vortex');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-vortex': InstanceType<typeof OrbuxScanVortex>;
  }
}
