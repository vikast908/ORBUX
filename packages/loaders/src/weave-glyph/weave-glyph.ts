import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Glyph — a distinct glyph structure driven by a weave motion topology. */
export const OrbuxWeaveGlyph = defineGeneratedLoader('orbux-weave-glyph', 'weave-glyph');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-glyph': InstanceType<typeof OrbuxWeaveGlyph>;
  }
}
