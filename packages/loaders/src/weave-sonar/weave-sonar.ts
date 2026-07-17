import { defineGeneratedLoader } from '../generated-loader.js';

/** Weave Sonar — a distinct sonar structure driven by a weave motion topology. */
export const OrbuxWeaveSonar = defineGeneratedLoader('orbux-weave-sonar', 'weave-sonar');

declare global {
  interface HTMLElementTagNameMap {
    'orbux-weave-sonar': InstanceType<typeof OrbuxWeaveSonar>;
  }
}
