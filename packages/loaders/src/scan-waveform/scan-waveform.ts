import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Waveform — a distinct waveform structure driven by a scan motion topology. */
export const OrbuxScanWaveform = defineGeneratedLoader('orbux-scan-waveform', 'scan-waveform');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-waveform': InstanceType<typeof OrbuxScanWaveform>;
  }
}
