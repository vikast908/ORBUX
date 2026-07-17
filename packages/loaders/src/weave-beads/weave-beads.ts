import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Beads — a distinct beads structure driven by a weave motion topology. */
export const OrbuxWeaveBeads = defineGeneratedLoader('orbux-weave-beads', 'weave-beads');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-beads': InstanceType<typeof OrbuxWeaveBeads>;
  }
}
