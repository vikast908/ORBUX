import { defineGeneratedLoader } from '../generated-loader.js';

/** March Columns — a distinct columns structure driven by a march motion topology. */
export const OrbuxMarchColumns = defineGeneratedLoader('orbux-march-columns', 'march-columns');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-columns': InstanceType<typeof OrbuxMarchColumns>;
  }
}
