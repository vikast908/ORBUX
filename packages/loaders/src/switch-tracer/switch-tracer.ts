import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Tracer — a distinct tracer structure driven by a switch motion topology. */
export const OrbuxSwitchTracer = defineGeneratedLoader('orbux-switch-tracer', 'switch-tracer');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-tracer': InstanceType<typeof OrbuxSwitchTracer>;
  }
}
