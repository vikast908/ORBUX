import { defineGeneratedLoader } from '../generated-loader.js';

/** Switch Bloom — a distinct bloom structure driven by a switch motion topology. */
export const OrbuxSwitchBloom = defineGeneratedLoader('orbux-switch-bloom', 'switch-bloom');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-switch-bloom': InstanceType<typeof OrbuxSwitchBloom>;
  }
}
