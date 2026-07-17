import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Waveform — a distinct waveform structure driven by a fold motion topology. */
export const OrbuxFoldWaveform = defineGeneratedLoader('orbux-fold-waveform', 'fold-waveform');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-waveform': InstanceType<typeof OrbuxFoldWaveform>;
  }
}
