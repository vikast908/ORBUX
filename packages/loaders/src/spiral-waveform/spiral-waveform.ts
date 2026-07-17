import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Waveform — a distinct waveform structure driven by a spiral motion topology. */
export const OrbuxSpiralWaveform = defineGeneratedLoader(
  'orbux-spiral-waveform',
  'spiral-waveform',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-waveform': InstanceType<typeof OrbuxSpiralWaveform>;
  }
}
