import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Mesh — a distinct mesh structure driven by a shuffle motion topology. */
export const OrbuxShuffleMesh = defineGeneratedLoader('orbux-shuffle-mesh', 'shuffle-mesh');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-mesh': InstanceType<typeof OrbuxShuffleMesh>;
  }
}
