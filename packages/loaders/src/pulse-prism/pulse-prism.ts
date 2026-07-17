import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Prism — a distinct prism structure driven by a pulse motion topology. */
export const OrbuxPulsePrism = defineGeneratedLoader('orbux-pulse-prism', 'pulse-prism');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-prism': InstanceType<typeof OrbuxPulsePrism>;
  }
}
