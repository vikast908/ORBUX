import { defineGeneratedLoader } from '../generated-loader.js';

/** March Filament — a distinct filament structure driven by a march motion topology. */
export const OrbuxMarchFilament = defineGeneratedLoader('orbux-march-filament', 'march-filament');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-march-filament': InstanceType<typeof OrbuxMarchFilament>;
  }
}
