import { defineGeneratedLoader } from '../generated-loader.js';

/** Spiral Glyph — a distinct glyph structure driven by a spiral motion topology. */
export const OrbuxSpiralGlyph = defineGeneratedLoader('orbux-spiral-glyph', 'spiral-glyph');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-spiral-glyph': InstanceType<typeof OrbuxSpiralGlyph>;
  }
}
