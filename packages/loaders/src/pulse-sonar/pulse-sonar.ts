import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Sonar — a distinct sonar structure driven by a pulse motion topology. */
export const OrbuxPulseSonar = defineGeneratedLoader('orbux-pulse-sonar', 'pulse-sonar');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-sonar': InstanceType<typeof OrbuxPulseSonar>;
  }
}
