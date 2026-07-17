import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Prism — a distinct prism structure driven by a drift motion topology. */
export const OrbuxDriftPrism = defineGeneratedLoader('orbux-drift-prism', 'drift-prism');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-prism': InstanceType<typeof OrbuxDriftPrism>;
  }
}
