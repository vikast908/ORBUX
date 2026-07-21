#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = process.env.ORBUX_BASE_URL ?? 'http://127.0.0.1:4321';
const registry = JSON.parse(
  await readFile(new URL('../registry/registry.json', import.meta.url), 'utf8'),
);
const expectedLoaders = registry.loaders.length;
const expectedRecipes = 200;
const expectedSignatures = 11;
const expectedWebgl = registry.loaders.filter((loader) => loader.tier === 'webgl').length;
const expectedProgress = registry.loaders.filter((loader) => loader.supportsProgress).length;

const chrome = await findChrome();
const stopServer = await ensureServer(`${BASE_URL}/lab`);

try {
  await runPass('normal', []);
  await runPass('reduced fallback', ['--disable-webgl', '--force-prefers-reduced-motion=reduce']);
  console.log('\x1b[32m✔ browser: loader lab contract verified\x1b[0m');
} finally {
  await stopServer?.();
}

async function runPass(name, extraArgs) {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'orbux-browser-'));
  const child = spawn(
    chrome,
    [
      '--headless=new',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--window-size=1440,1200',
      ...extraArgs,
    ],
    { stdio: 'ignore', windowsHide: true },
  );

  try {
    const port = await waitForPort(profile);
    const target = await fetch(
      `http://127.0.0.1:${port}/json/new?${encodeURIComponent(`${BASE_URL}/lab`)}`,
      { method: 'PUT' },
    ).then((response) => response.json());
    const client = createClient(target.webSocketDebuggerUrl);
    await client.ready;
    const errors = [];
    client.on('Runtime.exceptionThrown', (event) => {
      errors.push(event.exceptionDetails?.text ?? 'Uncaught browser exception');
    });
    client.on('Runtime.consoleAPICalled', (event) => {
      if (event.type === 'error') errors.push(event.args?.map((arg) => arg.value).join(' '));
    });
    await client.send('Runtime.enable');
    await client.send('Page.enable');
    await waitForDocument(client);

    const result = await evaluate(
      client,
      `(async () => {
        const elements = [...document.querySelectorAll('[data-lab-loader]')];
        const recipes = elements.filter((element) => element.dataset.motion && element.dataset.form);
        const signatures = elements.filter((element) => element.hasAttribute('data-signature-loader'));
        const recipeMotions = new Set(recipes.map((element) => element.dataset.motion));
        const recipeForms = new Set(recipes.map((element) => element.dataset.form));
        const recipeAnimationNames = new Set();
        const animatedRecipes = recipes.filter((element) => {
          const piece = element.shadowRoot?.querySelector('.piece');
          const animationName = piece ? getComputedStyle(piece).animationName : 'none';
          if (animationName !== 'none') recipeAnimationNames.add(animationName);
          return animationName !== 'none';
        }).length;
        const formFingerprints = new Set();
        for (const form of recipeForms) {
          const element = recipes.find((candidate) => candidate.dataset.form === form);
          const stage = element?.shadowRoot?.querySelector('.stage');
          const pieces = [...(element?.shadowRoot?.querySelectorAll('.piece') ?? [])];
          const stageStyle = stage ? getComputedStyle(stage) : null;
          const first = pieces[0] ? getComputedStyle(pieces[0]) : null;
          const second = pieces[1] ? getComputedStyle(pieces[1]) : null;
          formFingerprints.add([
            element?.dataset.layout,
            pieces.length,
            stageStyle?.display,
            stageStyle?.gridTemplateColumns,
            stageStyle?.flexDirection,
            stageStyle?.alignItems,
            stageStyle?.padding,
            first?.position,
            first?.width,
            first?.height,
            first?.borderRadius,
            first?.borderStyle,
            first?.backgroundImage,
            first?.clipPath,
            first?.rotate,
            second?.borderStyle,
            second?.translate,
          ].join('|'));
        }
        const sharedSheetRecipes = recipes.filter(
          (element) => (element.shadowRoot?.adoptedStyleSheets.length ?? 0) >= 3,
        ).length;
        const sharedRecipeStylesheetCount = new Set(
          recipes.flatMap((element) => [...(element.shadowRoot?.adoptedStyleSheets ?? [])]),
        ).size;
        const inlineRecipeStyleCharacters = recipes.reduce(
          (total, element) => total + [...(element.shadowRoot?.querySelectorAll('style[data-recipe-style]') ?? [])]
            .reduce((length, style) => length + (style.textContent?.length ?? 0), 0),
          0,
        );
        const persistentWillChange = recipes.filter((element) => {
          const piece = element.shadowRoot?.querySelector('.piece');
          return piece && getComputedStyle(piece).willChange !== 'auto';
        }).length;
        const signatureFingerprints = new Set(signatures.map((element) => {
          const nodes = [...(element.shadowRoot?.querySelectorAll('*') ?? [])].slice(0, 18);
          return [
            element.shadowRoot?.querySelector('[part]')?.getAttribute('part'),
            nodes.length,
            ...nodes.map((node) => {
              const style = getComputedStyle(node);
              return [
                node.className,
                style.position,
                style.borderRadius,
                style.backgroundImage,
                style.clipPath,
                style.animationName,
              ].join(':');
            }),
          ].join('|');
        }));
        const progress = elements.filter((element) => element.hasAttribute('data-progress-capable'));
        const states = ['idle', 'thinking', 'streaming', 'tool-calling', 'waiting', 'done', 'error', 'cancelled'];
        const reflectedStates = {};
        for (const state of states) {
          for (const element of elements) element.setAttribute('state', state);
          await new Promise((resolve) => setTimeout(resolve, 30));
          reflectedStates[state] = elements.filter((element) => element.getAttribute('data-state') === state).length;
        }
        for (const element of progress) element.setAttribute('progress', '0.64');
        for (const element of elements) element.setAttribute('state', 'done');
        await new Promise((resolve) => setTimeout(resolve, 300));
        const settledDone = elements.filter((element) => element.getAttribute('data-settled') === 'true').length;
        for (const element of elements) element.setAttribute('state', 'error');
        window.dispatchEvent(new Event('orbux:themechange'));
        await new Promise((resolve) => setTimeout(resolve, 300));
        const settledError = elements.filter((element) => element.getAttribute('data-settled') === 'true').length;
        // The user-initiated stop is a terminal state too: it must settle and
        // emit orbux:cancelled.
        let cancelEvents = 0;
        for (const element of elements) {
          element.addEventListener('orbux:cancelled', () => { cancelEvents++; }, { once: true });
        }
        for (const element of elements) element.setAttribute('state', 'cancelled');
        await new Promise((resolve) => setTimeout(resolve, 300));
        const settledCancelled = elements.filter((element) => element.getAttribute('data-settled') === 'true').length;
        let contextRecovery = null;
        const glCanvas = elements.map((element) => element.shadowRoot?.querySelector('canvas[part="canvas"]')).find((canvas) => canvas?.getContext('webgl'));
        const extension = glCanvas?.getContext('webgl')?.getExtension('WEBGL_lose_context');
        if (extension) {
          extension.loseContext();
          await new Promise((resolve) => setTimeout(resolve, 60));
          extension.restoreContext();
          await new Promise((resolve) => setTimeout(resolve, 180));
          contextRecovery = glCanvas.isConnected && glCanvas.getContext('webgl') != null;
        }
        return {
          count: elements.length,
          recipeCount: recipes.length,
          signatureCount: signatures.length,
          signatureFingerprintCount: signatureFingerprints.size,
          recipeMotionCount: recipeMotions.size,
          recipeFormCount: recipeForms.size,
          recipeAnimationNameCount: recipeAnimationNames.size,
          formFingerprintCount: formFingerprints.size,
          animatedRecipes,
          sharedSheetRecipes,
          sharedRecipeStylesheetCount,
          inlineRecipeStyleCharacters,
          persistentWillChange,
          shadowCount: elements.filter((element) => element.shadowRoot?.childElementCount).length,
          progressCount: progress.length,
          progressAria: progress.filter((element) => element.getAttribute('role') === 'progressbar' && element.getAttribute('aria-valuenow') === '64').length,
          reflectedStates,
          settledDone,
          settledError,
          settledCancelled,
          cancelEvents,
          settled: elements.filter((element) => element.getAttribute('data-settled') === 'true').length,
          reduced: elements.filter((element) => element.getAttribute('data-reduced-motion') === 'true').length,
          fallback: elements.filter((element) => element.shadowRoot?.querySelector('[part="fallback"]')).length,
          canvasParts: elements.filter((element) => element.shadowRoot?.querySelector('canvas[part="canvas"]')).length,
          contextRecovery,
        };
      })()`,
    );

    assert(
      result.count === expectedLoaders,
      `${name}: expected ${expectedLoaders} loaders, got ${result.count}`,
    );
    assert(
      result.shadowCount === expectedLoaders,
      `${name}: ${result.shadowCount} loaders rendered`,
    );
    assert(result.recipeCount === expectedRecipes, `${name}: generated recipe count drifted`);
    assert(result.signatureCount === expectedSignatures, `${name}: signature loader count drifted`);
    assert(
      result.signatureFingerprintCount === expectedSignatures,
      `${name}: signature loaders are not structurally distinct`,
    );
    assert(result.recipeMotionCount === 10, `${name}: motion topology count drifted`);
    assert(result.recipeFormCount === 20, `${name}: visual structure count drifted`);
    assert(result.formFingerprintCount === 20, `${name}: visual structures are not distinct`);
    assert(
      result.sharedSheetRecipes === expectedRecipes,
      `${name}: recipe stylesheets are not shared`,
    );
    assert(result.sharedRecipeStylesheetCount === 20, `${name}: stylesheet cache topology drifted`);
    assert(result.inlineRecipeStyleCharacters === 0, `${name}: recipe CSS was duplicated inline`);
    assert(result.persistentWillChange === 0, `${name}: recipe pieces retain compositor hints`);
    if (!extraArgs.includes('--force-prefers-reduced-motion=reduce')) {
      // 10 base motions + 5 layout-specific renderings (sway, equalize, fold-y,
      // spin, breathe) that replace a generic keyframe where it would be
      // invisible or shred the geometry.
      assert(result.recipeAnimationNameCount === 15, `${name}: computed motion styles drifted`);
      assert(
        result.animatedRecipes === expectedRecipes,
        `${name}: recipe animation CSS did not apply`,
      );
    }
    assert(result.progressCount === expectedProgress, `${name}: progress metadata count drifted`);
    assert(result.progressAria === expectedProgress, `${name}: determinate ARIA contract failed`);
    assert(
      Object.values(result.reflectedStates).every((count) => count === expectedLoaders),
      `${name}: not every state reflected across the catalog`,
    );
    assert(result.settledDone === expectedLoaders, `${name}: done states did not settle`);
    assert(result.settledError === expectedLoaders, `${name}: error states did not settle`);
    assert(result.settledCancelled === expectedLoaders, `${name}: cancelled states did not settle`);
    assert(
      result.cancelEvents === expectedLoaders,
      `${name}: orbux:cancelled did not fire for every loader`,
    );
    assert(result.settled === expectedLoaders, `${name}: terminal states did not settle`);
    if (extraArgs.includes('--force-prefers-reduced-motion=reduce')) {
      assert(result.reduced === expectedLoaders, `${name}: reduced motion was not reflected`);
      assert(result.fallback === expectedWebgl, `${name}: WebGL fallbacks were not rendered`);
    } else {
      assert(result.canvasParts >= 5, `${name}: canvas parts are missing`);
      assert(result.contextRecovery !== false, `${name}: WebGL context did not recover`);
    }
    assert(errors.length === 0, `${name}: ${errors.join('; ')}`);
    client.close();
    console.log(`  ✔ ${name}`);
  } finally {
    child.kill();
    await delay(250);
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await rm(profile, { recursive: true, force: true });
        break;
      } catch (error) {
        if (error?.code !== 'EBUSY' || attempt === 4) {
          console.warn(`Could not remove temporary Chrome profile: ${error.message}`);
          break;
        }
        await delay(200);
      }
    }
  }
}

function createClient(url) {
  const socket = new WebSocket(url);
  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();
  const ready = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', (message) => {
    const payload = JSON.parse(message.data);
    if (payload.id) {
      const entry = pending.get(payload.id);
      if (!entry) return;
      pending.delete(payload.id);
      if (payload.error) entry.reject(new Error(payload.error.message));
      else entry.resolve(payload.result);
      return;
    }
    for (const listener of listeners.get(payload.method) ?? []) listener(payload.params ?? {});
  });
  return {
    ready,
    send(method, params = {}) {
      const id = nextId++;
      socket.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    },
    on(method, listener) {
      const entries = listeners.get(method) ?? [];
      entries.push(listener);
      listeners.set(method, entries);
    },
    close() {
      socket.close();
    },
  };
}

async function evaluate(client, expression) {
  const response = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.text);
  return response.result.value;
}

async function waitForDocument(client) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const ready = await evaluate(
      client,
      'document.readyState === "complete" && customElements.get("orbux-pulse-dots") != null',
    );
    if (ready) return;
    await delay(50);
  }
  throw new Error('Browser page did not become ready');
}

async function waitForPort(profile) {
  const file = path.join(profile, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const [port] = (await readFile(file, 'utf8')).split(/\r?\n/);
      if (port) return Number(port);
    } catch {}
    await delay(50);
  }
  throw new Error('Chrome did not expose a DevTools port');
}

async function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    process.platform === 'win32'
      ? path.join(process.env.PROGRAMFILES ?? '', 'Google/Chrome/Application/chrome.exe')
      : null,
    process.platform === 'win32'
      ? path.join(process.env['PROGRAMFILES(X86)'] ?? '', 'Google/Chrome/Application/chrome.exe')
      : null,
    process.platform === 'win32'
      ? path.join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/Application/chrome.exe')
      : null,
    process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : null,
    process.platform === 'linux' ? '/usr/bin/google-chrome' : null,
    process.platform === 'linux' ? '/usr/bin/chromium' : null,
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {}
  }
  throw new Error('Chrome not found. Set CHROME_PATH to run browser verification.');
}

async function assertReachable(url) {
  const response = await fetch(url);
  assert(response.ok, `${url} returned ${response.status}`);
}

async function ensureServer(labUrl) {
  try {
    await assertReachable(labUrl);
    return null;
  } catch {
    // Fall through and host the built site.
  }

  const dist = path.join(ROOT, 'apps', 'site', 'dist');
  if (!existsSync(path.join(dist, 'lab', 'index.html'))) {
    throw new Error(
      `Gallery not reachable at ${labUrl} and apps/site/dist is missing. Run \`pnpm site:build\` or \`pnpm dev\` first.`,
    );
  }

  const url = new URL(labUrl);
  const port = Number(url.port || 4321);
  const host = url.hostname || '127.0.0.1';
  const server = http.createServer((req, res) => {
    try {
      const reqPath = decodeURIComponent((req.url ?? '/').split('?')[0] || '/');
      let filePath = path.join(dist, reqPath);
      if (reqPath.endsWith('/')) filePath = path.join(filePath, 'index.html');
      else if (!path.extname(filePath) && existsSync(`${filePath}/index.html`)) {
        filePath = path.join(filePath, 'index.html');
      } else if (!path.extname(filePath) && existsSync(`${filePath}.html`)) {
        filePath = `${filePath}.html`;
      }
      if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const types = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.json': 'application/json',
        '.map': 'application/json',
      };
      res.writeHead(200, { 'Content-Type': types[ext] ?? 'application/octet-stream' });
      createReadStream(filePath).pipe(res);
    } catch (error) {
      res.writeHead(500);
      res.end(String(error));
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  console.log(`  · started local gallery at ${url.origin} from apps/site/dist`);
  await assertReachable(labUrl);
  return () =>
    new Promise((resolve) => {
      server.close(() => resolve());
    });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
