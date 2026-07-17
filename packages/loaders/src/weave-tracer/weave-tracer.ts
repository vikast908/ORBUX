import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Tracer — a distinct tracer structure driven by a weave motion topology. */
export const OrbuxWeaveTracer = defineGeneratedLoader('orbux-weave-tracer', 'weave-tracer');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-tracer': InstanceType<typeof OrbuxWeaveTracer>;
  }
}
