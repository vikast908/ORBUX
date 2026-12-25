/**
 * Shared plumbing for the headless browser checks: locate and launch Chrome,
 * speak the DevTools protocol, and serve the built gallery.
 */
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../apps/site/dist');

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.map': 'application/json',
};

export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function assert(condition, message) {
  if (!condition) throw new Error(message);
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
    } catch {
      // Try the next location.
    }
  }
  throw new Error('Chrome not found. Set CHROME_PATH to run browser verification.');
}

/** Launch headless Chrome on a throwaway profile. Always await `close()`. */
export async function launchChrome(extraArgs = []) {
  const chrome = await findChrome();
  const profile = await mkdtemp(path.join(os.tmpdir(), 'orbux-browser-'));
  // Hosted Linux runners restrict the user namespaces Chrome's sandbox needs, so
  // a downloaded Chrome aborts at startup. CI only loads our own local build.
  const sandboxArgs = process.platform === 'linux' && process.env.CI ? ['--no-sandbox'] : [];
  // Those runners have no GPU either, and Chrome only falls back to software WebGL when asked.
  const gpuArgs = process.env.CI ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
  const child = spawn(
    chrome,
    [
      '--headless=new',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--window-size=1440,1200',
      ...sandboxArgs,
      ...gpuArgs,
      ...extraArgs,
    ],
    { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true },
  );
  let log = '';
  child.stderr.on('data', (chunk) => {
    log = (log + chunk).slice(-4000);
  });
  let spawnError = null;
  child.once('error', (error) => {
    spawnError = error;
  });

  const close = async () => {
    child.kill();
    await delay(250);
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await rm(profile, { recursive: true, force: true });
        return;
      } catch (error) {
        if (error?.code !== 'EBUSY' || attempt === 4) {
          console.warn(`Could not remove temporary Chrome profile: ${error.message}`);
          return;
        }
        await delay(200);
      }
    }
  };

  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 300; attempt++) {
    try {
      const [port] = (await readFile(portFile, 'utf8')).split(/\r?\n/);
      if (port) return { port: Number(port), close };
    } catch {
      // Not written yet.
    }
    if (spawnError || child.exitCode || child.signalCode) break;
    await delay(50);
  }
  await close();
  const reason = spawnError?.message ?? (log.trim() || 'no output');
  throw new Error(`Chrome did not expose a DevTools port (${chrome}):\n${reason}`);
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

/** Open a tab. Uncaught exceptions and console errors are pushed to `errors`. */
export async function openPage(port, url, errors = []) {
  const target = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, {
    method: 'PUT',
  }).then((response) => response.json());
  const client = createClient(target.webSocketDebuggerUrl);
  await client.ready;
  client.on('Runtime.exceptionThrown', (event) => {
    errors.push(event.exceptionDetails?.text ?? 'Uncaught browser exception');
  });
  client.on('Runtime.consoleAPICalled', (event) => {
    if (event.type === 'error') errors.push(event.args?.map((arg) => arg.value).join(' '));
  });
  await client.send('Runtime.enable');
  await client.send('Page.enable');
  return client;
}

export async function evaluate(client, expression) {
  const response = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  const failure = response.exceptionDetails;
  if (failure) throw new Error(failure.exception?.description ?? failure.text);
  return response.result.value;
}

/** Wait for the load event (so module scripts have run) and for `check`. */
export async function waitReady(client, check, label) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await evaluate(client, `document.readyState === 'complete' && Boolean(${check})`)) return;
    await delay(50);
  }
  throw new Error(`Page not ready: ${label}`);
}

function resolveDistFile(requestUrl) {
  const requested = path.join(DIST, decodeURIComponent((requestUrl ?? '/').split('?')[0] || '/'));
  if (requested !== DIST && !requested.startsWith(DIST + path.sep)) return null;
  for (const file of [requested, path.join(requested, 'index.html'), `${requested}.html`]) {
    if (existsSync(file) && statSync(file).isFile()) return file;
  }
  return null;
}

/** Serve apps/site/dist. Resolves to a function that stops the server. */
export async function serveDist(port, host = '127.0.0.1') {
  if (!existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('apps/site/dist is missing. Run `pnpm site:build` first.');
  }
  const server = http.createServer((req, res) => {
    try {
      const file = resolveDistFile(req.url);
      if (!file) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const type = CONTENT_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type });
      createReadStream(file).pipe(res);
    } catch (error) {
      res.writeHead(500);
      res.end(String(error));
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  return () => new Promise((resolve) => server.close(() => resolve()));
}
