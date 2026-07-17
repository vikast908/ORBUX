import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Glyph — a distinct glyph structure driven by a pulse motion topology. */
export const OrbuxPulseGlyph = defineGeneratedLoader('orbux-pulse-glyph', 'pulse-glyph');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-glyph': InstanceType<typeof OrbuxPulseGlyph>;
  }
}
