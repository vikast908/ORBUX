import { defineGeneratedLoader } from '../generated-loader.js';

/** March Glyph — a distinct glyph structure driven by a march motion topology. */
export const OrbuxMarchGlyph = defineGeneratedLoader('orbux-march-glyph', 'march-glyph');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-glyph': InstanceType<typeof OrbuxMarchGlyph>;
  }
}
