import { defineGeneratedLoader } from '../generated-loader.js';

/** Pulse Mesh — a distinct mesh structure driven by a pulse motion topology. */
export const OrbuxPulseMesh = defineGeneratedLoader('orbux-pulse-mesh', 'pulse-mesh');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-mesh': InstanceType<typeof OrbuxPulseMesh>;
  }
}
