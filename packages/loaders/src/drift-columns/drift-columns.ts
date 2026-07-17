import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Columns — a distinct columns structure driven by a drift motion topology. */
export const OrbuxDriftColumns = defineGeneratedLoader('orbux-drift-columns', 'drift-columns');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-columns': InstanceType<typeof OrbuxDriftColumns>;
  }
}
