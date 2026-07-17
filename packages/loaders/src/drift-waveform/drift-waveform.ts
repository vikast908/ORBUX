import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Waveform — a distinct waveform structure driven by a drift motion topology. */
export const OrbuxDriftWaveform = defineGeneratedLoader('orbux-drift-waveform', 'drift-waveform');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-waveform': InstanceType<typeof OrbuxDriftWaveform>;
  }
}
