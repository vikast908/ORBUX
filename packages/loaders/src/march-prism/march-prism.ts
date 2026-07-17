import { defineGeneratedLoader } from '../generated-loader.js';

/** March Prism — a distinct prism structure driven by a march motion topology. */
export const OrbuxMarchPrism = defineGeneratedLoader('orbux-march-prism', 'march-prism');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-prism': InstanceType<typeof OrbuxMarchPrism>;
  }
}
