import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Ripple — a distinct ripple structure driven by a fold motion topology. */
export const OrbuxFoldRipple = defineGeneratedLoader('orbux-fold-ripple', 'fold-ripple');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-ripple': InstanceType<typeof OrbuxFoldRipple>;
  }
}
