import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://orbux.dev',
  vite: {
    // Workspace loader packages ship TypeScript source; let Vite transpile them.
    ssr: { noExternal: ['@orbux/core', '@orbux/loaders'] },
    resolve: {
      alias: {
        '@registry': fileURLToPath(new URL('../../registry/registry.json', import.meta.url)),
      },
    },
  },
});
