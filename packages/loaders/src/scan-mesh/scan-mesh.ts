import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Mesh — a distinct mesh structure driven by a scan motion topology. */
export const OrbuxScanMesh = defineGeneratedLoader('orbux-scan-mesh', 'scan-mesh');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-mesh': InstanceType<typeof OrbuxScanMesh>;
  }
}
