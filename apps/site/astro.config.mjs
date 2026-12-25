import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // Pages the collection replaced.
  redirects: Object.fromEntries(
    ['/matrix', ...[1, 2, 3, 4, 5, 6].map((page) => `/catalog/${page}`)].map((path) => [
      path,
      '/collection',
    ]),
  ),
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
          find: /^@vikast908\/loaders\/([a-z0-9-]+)$/,
          replacement: fileURLToPath(new URL('../../packages/loaders/src', import.meta.url)).concat(
            '/$1/$1.ts',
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
