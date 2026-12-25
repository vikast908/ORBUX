#!/usr/bin/env node
/**
 * Build one dependency-free browser ESM bundle per loader, plus a standalone
 * HTML demo file that inlines the bundle for offline download.
 */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LOADERS_DIR = path.join(ROOT, 'packages', 'loaders', 'src');
const CORE_ENTRY = path.join(ROOT, 'packages', 'core', 'src', 'index.ts');
const OUT_DIR = path.join(ROOT, 'apps', 'site', 'public', 'orbux');

/** @type {Record<string, string>} */
const entryPoints = {};
/** @type {Map<string, { id: string, name: string, tag: string, tier: string, preview?: { primary?: string, secondary?: string } }>} */
const metas = new Map();

const entries = await readdir(LOADERS_DIR, { withFileTypes: true });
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
  metas.set(meta.id, meta);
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
  alias: { '@vikast908/core': CORE_ENTRY },
  logLevel: 'warning',
});

let htmlCount = 0;
for (const id of Object.keys(entryPoints)) {
  const meta = metas.get(id);
  if (!meta) continue;
  const jsPath = path.join(OUT_DIR, `${id}.js`);
  let js = await readFile(jsPath, 'utf8');
  // Drop source map references so offline file:// demos stay clean.
  js = js.replace(/\n?\/\/[#@]\s*sourceMappingURL=.*$/gm, '').trim();
  const html = renderStandaloneHtml(meta, js);
  await writeFile(path.join(OUT_DIR, `${id}.html`), html, 'utf8');
  htmlCount += 1;
}

console.log(`\x1b[32m✔ browser bundles: ${Object.keys(entryPoints).length} loaders\x1b[0m`);
console.log(`\x1b[32m✔ standalone HTML: ${htmlCount} demos\x1b[0m`);
console.log(`  → ${path.relative(ROOT, OUT_DIR)}`);

/**
 * @param {{ id: string, name: string, tag: string, tier?: string, preview?: { primary?: string, secondary?: string } }} meta
 * @param {string} js
 */
function renderStandaloneHtml(meta, js) {
  const primary = meta.preview?.primary ?? '#6366f1';
  const secondary = meta.preview?.secondary ?? '#a855f7';
  // WebGL loaders carry a palette per state; pinning one color would flatten it.
  const ownPalette = meta.tier === 'webgl' && !meta.preview;
  const size = meta.tier === 'webgl' ? '160px' : '96px';
  const title = escapeHtml(`OrbUX — ${meta.name}`);
  const name = escapeHtml(meta.name);
  const tag = meta.tag;
  const id = meta.id;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <title>${title}</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f5f5f7;
      --surface: #ffffff;
      --text: #1d1d1f;
      --muted: #6e6e73;
      --border: rgba(0, 0, 0, 0.1);
      --accent: ${primary};
      --accent-2: ${secondary};
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #000000;
        --surface: #1c1c1e;
        --text: #f5f5f7;
        --muted: #a1a1a6;
        --border: rgba(255, 255, 255, 0.12);
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      gap: 1.25rem;
      padding: 2rem 1.25rem 3rem;
      font: 15px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: var(--text);
      background:
        radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--accent) 14%, transparent), transparent 42%),
        var(--bg);
    }
    .panel {
      display: grid;
      justify-items: center;
      gap: 1rem;
      width: min(100%, 28rem);
      padding: 1.5rem 1.25rem 1.35rem;
      border: 1px solid var(--border);
      border-radius: 24px;
      background: color-mix(in srgb, var(--surface) 92%, transparent);
      box-shadow: 0 18px 50px rgba(0, 0, 0, 0.08);
    }
    .stage {
      display: grid;
      place-items: center;
      min-block-size: 12rem;
      width: 100%;
    }
    h1 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 650;
      letter-spacing: -0.02em;
      text-align: center;
    }
    p {
      margin: 0;
      color: var(--muted);
      font-size: 0.82rem;
      text-align: center;
    }
    .states {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.4rem;
    }
    .states button {
      appearance: none;
      border: 1px solid var(--border);
      border-radius: 999px;
      background: transparent;
      color: var(--text);
      font: inherit;
      font-size: 0.75rem;
      padding: 0.35rem 0.65rem;
      cursor: pointer;
    }
    .states button[aria-pressed="true"] {
      border-color: color-mix(in srgb, var(--accent) 55%, var(--border));
      background: color-mix(in srgb, var(--accent) 14%, transparent);
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.78rem;
    }
    ${tag} {
      --orbux-size: ${size};
      ${ownPalette ? '' : '--orbux-color: var(--accent);\n      --orbux-color-2: var(--accent-2);'}
    }
  </style>
</head>
<body>
  <div class="panel">
    <div class="stage">
      <${tag} id="loader" state="thinking"></${tag}>
    </div>
    <div>
      <h1>${name}</h1>
      <p>Standalone OrbUX demo · <code>${escapeHtml(id)}</code></p>
    </div>
    <div class="states" id="states" role="group" aria-label="Agent state">
      <button type="button" data-state="idle">idle</button>
      <button type="button" data-state="thinking" aria-pressed="true">thinking</button>
      <button type="button" data-state="streaming">streaming</button>
      <button type="button" data-state="tool-calling">tool-calling</button>
      <button type="button" data-state="waiting">waiting</button>
      <button type="button" data-state="done">done</button>
      <button type="button" data-state="error">error</button>
      <button type="button" data-state="cancelled">cancelled</button>
    </div>
  </div>
  <script type="module">
${js}
const loader = document.getElementById('loader');
const buttons = [...document.querySelectorAll('#states button')];
for (const button of buttons) {
  button.addEventListener('click', () => {
    const state = button.getAttribute('data-state') ?? 'thinking';
    loader?.setAttribute('state', state);
    for (const other of buttons) {
      other.setAttribute('aria-pressed', String(other === button));
    }
  });
}
  </script>
</body>
</html>
`;
}

/** @param {string} value */
function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
