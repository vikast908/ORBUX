import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Tracer — a distinct tracer structure driven by a pulse motion topology. */
export const OrbuxPulseTracer = defineGeneratedLoader('orbux-pulse-tracer', 'pulse-tracer');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-tracer': InstanceType<typeof OrbuxPulseTracer>;
  }
}
