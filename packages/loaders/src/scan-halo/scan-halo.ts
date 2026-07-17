import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Halo — a distinct halo structure driven by a scan motion topology. */
export const OrbuxScanHalo = defineGeneratedLoader('orbux-scan-halo', 'scan-halo');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-halo': InstanceType<typeof OrbuxScanHalo>;
  }
}
