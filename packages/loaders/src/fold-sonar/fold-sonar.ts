import { defineGeneratedLoader } from '../generated-loader.js';

/** Fold Sonar — a distinct sonar structure driven by a fold motion topology. */
export const OrbuxFoldSonar = defineGeneratedLoader('orbux-fold-sonar', 'fold-sonar');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fold-sonar': InstanceType<typeof OrbuxFoldSonar>;
  }
}
