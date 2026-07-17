import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Cascade — a distinct cascade structure driven by a shuffle motion topology. */
export const OrbuxShuffleCascade = defineGeneratedLoader(
  'orbux-shuffle-cascade',
  'shuffle-cascade',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-cascade': InstanceType<typeof OrbuxShuffleCascade>;
  }
}
