import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Waveform — a distinct waveform structure driven by a orbit motion topology. */
export const OrbuxOrbitWaveform = defineGeneratedLoader('orbux-orbit-waveform', 'orbit-waveform');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-waveform': InstanceType<typeof OrbuxOrbitWaveform>;
  }
}
