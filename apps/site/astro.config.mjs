import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  vite: {
    // Workspace loader packages ship TypeScript source; let Vite transpile them.
    ssr: { noExternal: ['@vikast908/core', '@vikast908/loaders'] },
    resolve: {
      alias: [
        {
          find: '@registry',
          replacement: fileURLToPath(new URL('../../registry/registry.json', import.meta.url)),
        },
        {
          find: '@vikast908/core',
          replacement: fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
        },
        {
          find: '@vikast908/loaders/preflight.css',
          replacement: fileURLToPath(
            new URL('../../packages/loaders/preflight.css', import.meta.url),
          ),
        },
        {
          find: '@vikast908/loaders',
          replacement: fileURLToPath(
            new URL('../../packages/loaders/src/index.ts', import.meta.url),
          ),
        },
      ],
    },
  },
});
