import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Tracer — a distinct tracer structure driven by a fold motion topology. */
export const OrbuxFoldTracer = defineGeneratedLoader('orbux-fold-tracer', 'fold-tracer');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-tracer': InstanceType<typeof OrbuxFoldTracer>;
  }
}
