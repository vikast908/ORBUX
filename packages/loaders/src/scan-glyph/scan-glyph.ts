import { defineGeneratedLoader } from '../generated-loader.js';

/** Scan Glyph — a distinct glyph structure driven by a scan motion topology. */
export const OrbuxScanGlyph = defineGeneratedLoader('orbux-scan-glyph', 'scan-glyph');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-scan-glyph': InstanceType<typeof OrbuxScanGlyph>;
  }
}
