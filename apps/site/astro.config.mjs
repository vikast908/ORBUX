import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://orbux.dev',
  vite: {
    // Workspace loader packages ship TypeScript source; let Vite transpile them.
    ssr: { noExternal: ['@orbux/core', '@orbux/loaders'] },
    resolve: {
      alias: [
        {
          find: '@registry',
          replacement: fileURLToPath(new URL('../../registry/registry.json', import.meta.url)),
        },
        {
          find: '@orbux/core',
          replacement: fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
        },
        {
          find: '@orbux/loaders/preflight.css',
          replacement: fileURLToPath(
            new URL('../../packages/loaders/preflight.css', import.meta.url),
          ),
        },
        {
          find: '@orbux/loaders',
          replacement: fileURLToPath(
            new URL('../../packages/loaders/src/index.ts', import.meta.url),
          ),
        },
      ],
    },
  },
});
