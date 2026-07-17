import { defineGeneratedLoader } from '../generated-loader.js';

/** Drift Glyph — a distinct glyph structure driven by a drift motion topology. */
export const OrbuxDriftGlyph = defineGeneratedLoader('orbux-drift-glyph', 'drift-glyph');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drift-glyph': InstanceType<typeof OrbuxDriftGlyph>;
  }
}
