import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Glyph — a distinct glyph structure driven by a fold motion topology. */
export const OrbuxFoldGlyph = defineGeneratedLoader('orbux-fold-glyph', 'fold-glyph');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-glyph': InstanceType<typeof OrbuxFoldGlyph>;
  }
}
