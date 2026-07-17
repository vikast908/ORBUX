import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Waveform — a distinct waveform structure driven by a pulse motion topology. */
export const OrbuxPulseWaveform = defineGeneratedLoader('orbux-pulse-waveform', 'pulse-waveform');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-waveform': InstanceType<typeof OrbuxPulseWaveform>;
  }
}
