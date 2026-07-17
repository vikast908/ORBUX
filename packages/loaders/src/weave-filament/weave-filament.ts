import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Filament — a distinct filament structure driven by a weave motion topology. */
export const OrbuxWeaveFilament = defineGeneratedLoader('orbux-weave-filament', 'weave-filament');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-filament': InstanceType<typeof OrbuxWeaveFilament>;
  }
}
