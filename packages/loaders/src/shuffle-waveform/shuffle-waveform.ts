import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Waveform — a distinct waveform structure driven by a shuffle motion topology. */
export const OrbuxShuffleWaveform = defineGeneratedLoader(
  'orbux-shuffle-waveform',
  'shuffle-waveform',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-waveform': InstanceType<typeof OrbuxShuffleWaveform>;
  }
}
