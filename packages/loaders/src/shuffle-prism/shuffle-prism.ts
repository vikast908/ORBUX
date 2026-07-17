import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Prism — a distinct prism structure driven by a shuffle motion topology. */
export const OrbuxShufflePrism = defineGeneratedLoader('orbux-shuffle-prism', 'shuffle-prism');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-prism': InstanceType<typeof OrbuxShufflePrism>;
  }
}
