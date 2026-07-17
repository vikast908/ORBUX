import { defineGeneratedLoader } from '../generated-loader.js';

/** Orbit Glyph — a distinct glyph structure driven by a orbit motion topology. */
export const OrbuxOrbitGlyph = defineGeneratedLoader('orbux-orbit-glyph', 'orbit-glyph');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-orbit-glyph': InstanceType<typeof OrbuxOrbitGlyph>;
  }
}
