import { defineGeneratedLoader } from '../generated-loader.js';

/** March Portal — a distinct portal structure driven by a march motion topology. */
export const OrbuxMarchPortal = defineGeneratedLoader('orbux-march-portal', 'march-portal');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-portal': InstanceType<typeof OrbuxMarchPortal>;
  }
}
