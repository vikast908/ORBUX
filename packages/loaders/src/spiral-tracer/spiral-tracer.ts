import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Tracer — a distinct tracer structure driven by a spiral motion topology. */
export const OrbuxSpiralTracer = defineGeneratedLoader('orbux-spiral-tracer', 'spiral-tracer');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-tracer': InstanceType<typeof OrbuxSpiralTracer>;
  }
}
