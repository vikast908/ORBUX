import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Tracer — a distinct tracer structure driven by a scan motion topology. */
export const OrbuxScanTracer = defineGeneratedLoader('orbux-scan-tracer', 'scan-tracer');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-tracer': InstanceType<typeof OrbuxScanTracer>;
  }
}
