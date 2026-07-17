import { defineGeneratedLoader } from '../generated-loader.js';

/** March Tracer — a distinct tracer structure driven by a march motion topology. */
export const OrbuxMarchTracer = defineGeneratedLoader('orbux-march-tracer', 'march-tracer');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-tracer': InstanceType<typeof OrbuxMarchTracer>;
  }
}
