import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Waveform — a distinct waveform structure driven by a weave motion topology. */
export const OrbuxWeaveWaveform = defineGeneratedLoader('orbux-weave-waveform', 'weave-waveform');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-waveform': InstanceType<typeof OrbuxWeaveWaveform>;
  }
}
