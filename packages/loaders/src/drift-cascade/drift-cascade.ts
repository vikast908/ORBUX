import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Cascade — a distinct cascade structure driven by a drift motion topology. */
export const OrbuxDriftCascade = defineGeneratedLoader('orbux-drift-cascade', 'drift-cascade');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-cascade': InstanceType<typeof OrbuxDriftCascade>;
  }
}
