import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Filament — a distinct filament structure driven by a switch motion topology. */
export const OrbuxSwitchFilament = defineGeneratedLoader(
  'orbux-switch-filament',
  'switch-filament',
);

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-filament': InstanceType<typeof OrbuxSwitchFilament>;
  }
}
