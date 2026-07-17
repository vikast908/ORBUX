import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Tracer — a distinct tracer structure driven by a orbit motion topology. */
export const OrbuxOrbitTracer = defineGeneratedLoader('orbux-orbit-tracer', 'orbit-tracer');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-tracer': InstanceType<typeof OrbuxOrbitTracer>;
  }
}
