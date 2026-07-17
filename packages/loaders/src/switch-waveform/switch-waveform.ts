import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Waveform — a distinct waveform structure driven by a switch motion topology. */
export const OrbuxSwitchWaveform = defineGeneratedLoader(
  'orbux-switch-waveform',
  'switch-waveform',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-waveform': InstanceType<typeof OrbuxSwitchWaveform>;
  }
}
