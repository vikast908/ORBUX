import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Satellite — a distinct satellite structure driven by a weave motion topology. */
export const OrbuxWeaveSatellite = defineGeneratedLoader(
  'orbux-weave-satellite',
  'weave-satellite',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-satellite': InstanceType<typeof OrbuxWeaveSatellite>;
  }
}
