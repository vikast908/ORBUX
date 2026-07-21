#!/usr/bin/env node
/** Validate loader metadata, inline publishable source, and atomically build the registry. */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import Ajv from 'ajv';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LOADERS_DIR = path.join(ROOT, 'packages', 'loaders', 'src');
const OUT_FILE = path.join(ROOT, 'registry', 'registry.json');
const SCHEMA_FILE = path.join(ROOT, 'registry', 'schema.json');
const CORE_ENTRY = path.join(ROOT, 'packages', 'core', 'src', 'index.ts');
// `lottie` stays a valid tier in the schema for the future, but the registry
// does not advertise it while no Lottie loader ships (an empty filter reads as
// broken). Re-add it here the moment a Lottie loader lands.
const VALID_TIERS = ['css-svg', 'canvas', 'webgl'];
const VALID_STATES = [
  'idle',
  'thinking',
  'streaming',
  'tool-calling',
  'waiting',
  'done',
  'error',
  'cancelled',
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/**
 * Where a loader fits in an interface. This is the gallery's primary filter —
 * a builder cares "is this for a chat message or a button?" far more than
 * "is it Canvas or CSS?". Authored `useCases` in meta.json always win; this
 * derives a sensible default from tier, tags, and placement when absent.
 */
function deriveUseCases(meta) {
  if (Array.isArray(meta.useCases) && meta.useCases.length > 0) return meta.useCases;
  const cases = new Set();
  const tags = new Set(meta.tags ?? []);
  const id = meta.id;
  const has = (...needles) => needles.some((n) => id.includes(n));

  if (meta.supportsProgress || has('progress')) cases.add('progress');
  if ((meta.placement ?? []).includes('background') || tags.has('background')) cases.add('ambient');
  if (has('button') || tags.has('button')) cases.add('button');
  if (
    has('skeleton', 'shimmer', 'typing', 'caret') ||
    tags.has('skeleton') ||
    tags.has('placeholder')
  )
    cases.add('message');
  if (
    has('wave', 'waveform', 'scope', 'sonar', 'signal', 'radar') ||
    tags.has('audio') ||
    tags.has('voice')
  )
    cases.add('voice');
  if (meta.tier === 'webgl' || meta.tier === 'canvas' || tags.has('signature'))
    cases.add('showcase');
  if (tags.has('recipe') || tags.has('generated-recipe')) {
    cases.add('chat');
    cases.add('inline');
  }
  // Every loader is at home inline in an assistant turn; use that as the floor.
  if (cases.size === 0) {
    cases.add('chat');
    cases.add('inline');
  }
  return [...cases];
}

function safeSourcePath(folder, file, dir) {
  assert(typeof file === 'string', `${dir}: every files entry must be a string`);
  const resolved = path.resolve(folder, file);
  const relative = path.relative(folder, resolved);
  assert(
    relative !== '' &&
      !relative.startsWith(`..${path.sep}`) &&
      relative !== '..' &&
      !path.isAbsolute(relative),
    `${dir}: listed file "${file}" escapes its loader folder`,
  );
  return resolved;
}

async function main() {
  const schema = JSON.parse(await readFile(SCHEMA_FILE, 'utf8'));
  const ajv = new Ajv({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);
  const entries = await readdir(LOADERS_DIR, { withFileTypes: true });
  const loaderDirs = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  const loaders = [];
  const seenIds = new Set();
  const bundleEntries = {};

  for (const dir of loaderDirs) {
    const folder = path.join(LOADERS_DIR, dir);
    const metaPath = path.join(folder, 'meta.json');
    let meta;
    try {
      meta = JSON.parse(await readFile(metaPath, 'utf8'));
    } catch (error) {
      throw new Error(`${dir}/meta.json could not be read or parsed`, { cause: error });
    }

    if (!validate(meta)) {
      const details = ajv.errorsText(validate.errors, { separator: '\n  ' });
      throw new Error(`${dir}/meta.json failed schema validation:\n  ${details}`);
    }
    assert(meta.id === dir, `${dir}/meta.json: id "${meta.id}" must match folder name "${dir}"`);
    assert(!seenIds.has(meta.id), `duplicate loader id "${meta.id}"`);
    seenIds.add(meta.id);
    bundleEntries[meta.id] = path.join(folder, `${meta.id}.ts`);

    const code = {};
    let sizeBytes = 0;
    for (const file of meta.files) {
      const filePath = safeSourcePath(folder, file, dir);
      let contents;
      try {
        contents = await readFile(filePath, 'utf8');
      } catch (error) {
        throw new Error(`${dir}: listed file "${file}" could not be read`, { cause: error });
      }
      code[file] = contents;
      sizeBytes += Buffer.byteLength(contents, 'utf8');
    }

    const { $schema: _editorSchema, ...publishableMeta } = meta;
    loaders.push({
      ...publishableMeta,
      tags: meta.tags ?? [],
      useCases: deriveUseCases(meta),
      supportsProgress: meta.supportsProgress ?? false,
      placement: meta.placement ?? ['block'],
      dependencies: meta.dependencies ?? {},
      internalDeps: meta.internalDeps ?? [],
      cssVars: meta.cssVars ?? [],
      license: meta.license ?? 'MIT',
      sourceDir: `packages/loaders/src/${dir}`,
      sizeBytes,
      code,
    });
  }

  const bundleSizes = await measureBrowserBundles(bundleEntries);
  for (const loader of loaders) {
    const sizes = bundleSizes.get(loader.id);
    assert(sizes, `${loader.id}: browser bundle size was not produced`);
    loader.bundleBytes = sizes.bundleBytes;
    loader.gzipBytes = sizes.gzipBytes;
  }

  loaders.sort((a, b) => a.name.localeCompare(b.name));
  const registry = {
    schema: 'https://raw.githubusercontent.com/vikast908/ORBUX/main/registry/registry.schema.json',
    version: 1,
    count: loaders.length,
    tiers: VALID_TIERS,
    states: VALID_STATES,
    loaders,
  };

  // Validation and source reads have all succeeded before the output is touched.
  await writeFile(OUT_FILE, `${JSON.stringify(registry, null, 2)}\n`, 'utf8');
  const byTier = VALID_TIERS.map(
    (tier) => `${tier}: ${loaders.filter((loader) => loader.tier === tier).length}`,
  ).join('  ·  ');
  console.log(`\x1b[32m✔ registry: ${loaders.length} loaders\x1b[0m  (${byTier})`);
  console.log(`  → ${path.relative(ROOT, OUT_FILE)}`);
}

async function measureBrowserBundles(entryPoints) {
  const result = await build({
    entryPoints,
    outdir: path.join(ROOT, '.orbux-size-measurement'),
    entryNames: '[name]',
    bundle: true,
    write: false,
    minify: true,
    legalComments: 'none',
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    alias: { '@vikast908/core': CORE_ENTRY },
    logLevel: 'silent',
  });
  const sizes = new Map();
  for (const file of result.outputFiles) {
    if (!file.path.endsWith('.js')) continue;
    sizes.set(path.basename(file.path, '.js'), {
      bundleBytes: file.contents.byteLength,
      gzipBytes: gzipSync(file.contents).byteLength,
    });
  }
  assert(sizes.size === Object.keys(entryPoints).length, 'Not every loader produced a bundle size');
  return sizes;
}

main().catch((error) => {
  console.error(`\x1b[31m✖ registry: ${error.stack || String(error)}\x1b[0m`);
  process.exit(1);
});
