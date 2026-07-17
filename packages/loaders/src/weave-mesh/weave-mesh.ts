import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Mesh — a distinct mesh structure driven by a weave motion topology. */
export const OrbuxWeaveMesh = defineGeneratedLoader('orbux-weave-mesh', 'weave-mesh');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-mesh': InstanceType<typeof OrbuxWeaveMesh>;
  }
}
