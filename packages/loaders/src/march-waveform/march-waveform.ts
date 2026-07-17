import { defineGeneratedLoader } from '../generated-loader.js';

/** March Waveform — a distinct waveform structure driven by a march motion topology. */
export const OrbuxMarchWaveform = defineGeneratedLoader('orbux-march-waveform', 'march-waveform');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-waveform': InstanceType<typeof OrbuxMarchWaveform>;
  }
}
