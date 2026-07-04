#!/usr/bin/env node
/**
 * Build the machine-readable OrbUX registry.
 *
 * Scans every loader folder under packages/loaders/src, validates its meta.json,
 * inlines its source code (for the gallery's copy button and the future CLI),
 * and writes registry/registry.json.
 */
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LOADERS_DIR = path.join(ROOT, 'packages', 'loaders', 'src');
const OUT_FILE = path.join(ROOT, 'registry', 'registry.json');

const VALID_TIERS = ['css-svg', 'canvas', 'webgl', 'lottie'];
const VALID_STATES = ['idle', 'thinking', 'streaming', 'tool-calling', 'waiting', 'done', 'error'];
const REQUIRED = ['id', 'name', 'tag', 'tier', 'description', 'states', 'files', 'version'];

async function isDir(p) {
  try {
    return (await stat(p)).isDirectory();
  } catch {
    return false;
  }
}

function fail(msg) {
  console.error(`\x1b[31m✖ registry: ${msg}\x1b[0m`);
  process.exitCode = 1;
}

async function main() {
  const entries = await readdir(LOADERS_DIR, { withFileTypes: true });
  const loaderDirs = entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();

  const loaders = [];
  const seenIds = new Set();

  for (const dir of loaderDirs) {
    const folder = path.join(LOADERS_DIR, dir);
    const metaPath = path.join(folder, 'meta.json');
    if (!(await isDir(folder))) continue;

    let meta;
    try {
      meta = JSON.parse(await readFile(metaPath, 'utf8'));
    } catch {
      // Folders without a meta.json (e.g. shared helpers) are skipped silently.
      continue;
    }

    // ---- validation ----
    for (const key of REQUIRED) {
      if (meta[key] == null) fail(`${dir}/meta.json missing required field "${key}"`);
    }
    if (meta.id !== dir) fail(`${dir}/meta.json: id "${meta.id}" must match folder name "${dir}"`);
    if (seenIds.has(meta.id)) fail(`duplicate loader id "${meta.id}"`);
    seenIds.add(meta.id);
    if (!VALID_TIERS.includes(meta.tier)) fail(`${dir}: invalid tier "${meta.tier}"`);
    for (const s of meta.states ?? []) {
      if (!VALID_STATES.includes(s)) fail(`${dir}: invalid state "${s}"`);
    }

    // ---- inline source ----
    const code = {};
    let sizeBytes = 0;
    for (const file of meta.files ?? []) {
      const filePath = path.join(folder, file);
      try {
        const contents = await readFile(filePath, 'utf8');
        code[file] = contents;
        sizeBytes += Buffer.byteLength(contents, 'utf8');
      } catch {
        fail(`${dir}: listed file "${file}" not found`);
      }
    }

    loaders.push({
      ...meta,
      tags: meta.tags ?? [],
      states: meta.states ?? [],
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

  loaders.sort((a, b) => a.name.localeCompare(b.name));

  const registry = {
    schema: 'https://orbux.dev/schema/registry.json',
    version: 1,
    count: loaders.length,
    tiers: VALID_TIERS,
    states: VALID_STATES,
    loaders,
  };

  await writeFile(OUT_FILE, `${JSON.stringify(registry, null, 2)}\n`, 'utf8');

  const byTier = VALID_TIERS.map(
    (t) => `${t}: ${loaders.filter((l) => l.tier === t).length}`,
  ).join('  ·  ');
  console.log(`\x1b[32m✔ registry: ${loaders.length} loaders\x1b[0m  (${byTier})`);
  console.log(`  → ${path.relative(ROOT, OUT_FILE)}`);
}

main().catch((err) => {
  fail(err.stack || String(err));
  process.exit(1);
});
