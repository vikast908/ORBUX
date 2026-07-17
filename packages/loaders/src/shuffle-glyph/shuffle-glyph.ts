import { defineGeneratedLoader } from '../generated-loader.js';

/** Shuffle Glyph — a distinct glyph structure driven by a shuffle motion topology. */
export const OrbuxShuffleGlyph = defineGeneratedLoader('orbux-shuffle-glyph', 'shuffle-glyph');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shuffle-glyph': InstanceType<typeof OrbuxShuffleGlyph>;
  }
}
