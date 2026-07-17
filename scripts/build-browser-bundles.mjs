#!/usr/bin/env node
/** Build one dependency-free browser ESM bundle per loader for site copy snippets. */
import { mkdir, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LOADERS_DIR = path.join(ROOT, 'packages', 'loaders', 'src');
const CORE_ENTRY = path.join(ROOT, 'packages', 'core', 'src', 'index.ts');
const OUT_DIR = path.join(ROOT, 'apps', 'site', 'public', 'orbux');

const entries = await readdir(LOADERS_DIR, { withFileTypes: true });
const entryPoints = {};
for (const entry of entries) {
  if (!entry.isDirectory()) continue;
  const metaPath = path.join(LOADERS_DIR, entry.name, 'meta.json');
  let metaText;
  try {
    metaText = await readFile(metaPath, 'utf8');
  } catch (error) {
    throw new Error(`Cannot read ${path.relative(ROOT, metaPath)}`, { cause: error });
  }
  let meta;
  try {
    meta = JSON.parse(metaText);
  } catch (error) {
    throw new Error(`Invalid JSON in ${path.relative(ROOT, metaPath)}`, { cause: error });
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.id) || meta.id !== entry.name) {
    throw new Error(`Invalid loader id in ${path.relative(ROOT, metaPath)}`);
  }
  if (entryPoints[meta.id]) throw new Error(`Duplicate loader id: ${meta.id}`);
  entryPoints[meta.id] = path.join(LOADERS_DIR, entry.name, `${meta.id}.ts`);
}

await rm(OUT_DIR, { recursive: true, force: true });
await mkdir(OUT_DIR, { recursive: true });
await build({
  entryPoints,
  outdir: OUT_DIR,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  sourcemap: true,
  alias: { '@orbux/core': CORE_ENTRY },
  logLevel: 'warning',
});

console.log(`\x1b[32m✔ browser bundles: ${Object.keys(entryPoints).length} loaders\x1b[0m`);
console.log(`  → ${path.relative(ROOT, OUT_DIR)}`);
