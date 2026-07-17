import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Columns — a distinct columns structure driven by a shuffle motion topology. */
export const OrbuxShuffleColumns = defineGeneratedLoader(
  'orbux-shuffle-columns',
  'shuffle-columns',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-columns': InstanceType<typeof OrbuxShuffleColumns>;
  }
}
