import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Glyph — a distinct glyph structure driven by a switch motion topology. */
export const OrbuxSwitchGlyph = defineGeneratedLoader('orbux-switch-glyph', 'switch-glyph');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-glyph': InstanceType<typeof OrbuxSwitchGlyph>;
  }
}
