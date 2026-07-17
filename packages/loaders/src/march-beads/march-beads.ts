import { defineGeneratedLoader } from '../generated-loader.js';

/** March Beads — a distinct beads structure driven by a march motion topology. */
export const OrbuxMarchBeads = defineGeneratedLoader('orbux-march-beads', 'march-beads');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-beads': InstanceType<typeof OrbuxMarchBeads>;
  }
}
