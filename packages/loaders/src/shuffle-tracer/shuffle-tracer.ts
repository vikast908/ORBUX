import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Tracer — a distinct tracer structure driven by a shuffle motion topology. */
export const OrbuxShuffleTracer = defineGeneratedLoader('orbux-shuffle-tracer', 'shuffle-tracer');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-tracer': InstanceType<typeof OrbuxShuffleTracer>;
  }
}
