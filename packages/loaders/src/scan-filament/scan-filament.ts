import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Filament — a distinct filament structure driven by a scan motion topology. */
export const OrbuxScanFilament = defineGeneratedLoader('orbux-scan-filament', 'scan-filament');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-filament': InstanceType<typeof OrbuxScanFilament>;
  }
}
