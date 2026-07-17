import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Tracer — a distinct tracer structure driven by a drift motion topology. */
export const OrbuxDriftTracer = defineGeneratedLoader('orbux-drift-tracer', 'drift-tracer');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-tracer': InstanceType<typeof OrbuxDriftTracer>;
  }
}
