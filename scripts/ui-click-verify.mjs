#!/usr/bin/env node
/**
 * Headless UI click verification for the OrbUX gallery.
 * Serves apps/site/dist and exercises theme, filters, state buttons, controls, copy.
 */
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(ROOT, 'apps', 'site', 'dist');
const port = Number(process.env.ORBUX_UI_PORT || 4321);
const host = '127.0.0.1';
const BASE = `http://${host}:${port}`;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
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
      // try next
    }
  }
  throw new Error('Chrome not found. Set CHROME_PATH to run UI verification.');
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
  if (response.exceptionDetails) {
    const text = response.exceptionDetails.text ?? 'evaluate failed';
    throw new Error(text);
  }
  return response.result.value;
}

async function waitReady(client, check, label) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await evaluate(client, check)) return;
    await delay(50);
  }
  throw new Error(`Page not ready: ${label}`);
}

async function waitForPort(profile) {
  const file = path.join(profile, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const [portLine] = (await readFile(file, 'utf8')).split(/\r?\n/);
      if (portLine) return Number(portLine);
    } catch {
      // retry
    }
    await delay(50);
  }
  throw new Error('Chrome did not expose a DevTools port');
}

function startServer() {
  if (!existsSync(path.join(dist, 'index.html'))) {
    throw new Error('apps/site/dist missing. Run `pnpm site:build` first.');
  }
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
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}

async function openPage(dbgPort, urlPath, errors, tag) {
  const target = await fetch(
    `http://127.0.0.1:${dbgPort}/json/new?${encodeURIComponent(BASE + urlPath)}`,
    { method: 'PUT' },
  ).then((response) => response.json());
  const client = createClient(target.webSocketDebuggerUrl);
  await client.ready;
  await client.send('Runtime.enable');
  await client.send('Page.enable');
  client.on('Runtime.exceptionThrown', (event) => {
    errors.push(`${tag}: ${event.exceptionDetails?.text ?? 'Uncaught exception'}`);
  });
  client.on('Runtime.consoleAPICalled', (event) => {
    if (event.type === 'error') {
      errors.push(`${tag} console: ${event.args?.map((arg) => arg.value).join(' ')}`);
    }
  });
  return client;
}

const failures = [];
const errors = [];
const report = {};

const server = await startServer();
console.log(`  · serving gallery at ${BASE}`);

const chrome = await findChrome();
const profile = await mkdtemp(path.join(os.tmpdir(), 'orbux-ui-'));
const child = spawn(
  chrome,
  [
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--window-size=1440,1200',
  ],
  { stdio: 'ignore', windowsHide: true },
);

try {
  const dbgPort = await waitForPort(profile);

  // --- HOME ---
  {
    const client = await openPage(dbgPort, '/', errors, 'home');
    await waitReady(
      client,
      'document.readyState === "complete" && !!document.querySelector("[data-theme-toggle]") && customElements.get("orbux-pulse-orb") != null',
      'home',
    );
    report.home = await evaluate(
      client,
      `(async () => {
        const out = {};

        const themeBtn = document.querySelector('[data-theme-toggle]');
        const beforeTheme =
          document.documentElement.dataset.theme ||
          (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        themeBtn.click();
        await new Promise((r) => setTimeout(r, 60));
        const afterTheme = document.documentElement.dataset.theme;
        out.themeToggle = {
          before: beforeTheme,
          after: afterTheme,
          changed: beforeTheme !== afterTheme,
          aria: themeBtn.getAttribute('aria-label') || '',
        };
        themeBtn.click();

        const chips = [...document.querySelectorAll('[data-filter-tier]')];
        const cards = [...document.querySelectorAll('[data-card]')];
        // Tiers are css-svg | canvas | webgl (not a bare "css" slug).
        const tierChip =
          chips.find((c) => c.dataset.filterTier === 'canvas') ||
          chips.find((c) => c.dataset.filterTier && c.dataset.filterTier !== 'all');
        const allChip = chips.find((c) => c.dataset.filterTier === 'all');
        const selectedTier = tierChip?.dataset.filterTier ?? '';
        tierChip?.click();
        await new Promise((r) => setTimeout(r, 50));
        const visibleTier = cards.filter((c) => getComputedStyle(c).display !== 'none');
        const allMatchTier = visibleTier.every((c) => c.dataset.tier === selectedTier);
        allChip?.click();
        await new Promise((r) => setTimeout(r, 50));
        const visibleAll = cards.filter((c) => getComputedStyle(c).display !== 'none').length;
        out.filter = {
          chipCount: chips.length,
          cardCount: cards.length,
          selectedTier,
          visibleAfterTier: visibleTier.length,
          tierFilterHidesOthers:
            allMatchTier && visibleTier.length > 0 && visibleTier.length < cards.length,
          allRestores: visibleAll === cards.length,
        };

        const card = document.querySelector('[data-card][data-loader-scope]');
        const loader = card?.querySelector('[data-orbux]');
        const stateBtns = [...(card?.querySelectorAll('[data-set-state]') ?? [])];
        const targetBtn =
          stateBtns.find((b) => b.dataset.setState === 'error') || stateBtns[stateBtns.length - 1];
        const stateBefore = loader?.getAttribute('state');
        targetBtn?.click();
        await new Promise((r) => setTimeout(r, 60));
        out.stateSwitch = {
          found: !!card && stateBtns.length > 0,
          stateBefore,
          clicked: targetBtn?.dataset.setState,
          stateAfter: loader?.getAttribute('state'),
          dataState: loader?.getAttribute('data-state'),
          activeClass: !!targetBtn?.classList.contains('is-active'),
          works: loader?.getAttribute('state') === targetBtn?.dataset.setState,
        };

        const copyBtn = card?.querySelector('[data-copy-target]');
        if (copyBtn) {
          const prepared = !!copyBtn.querySelector('[data-copy-label]');
          copyBtn.click();
          await new Promise((r) => setTimeout(r, 150));
          out.copy = {
            prepared,
            feedback:
              copyBtn.classList.contains('has-copy-result') ||
              copyBtn.classList.contains('is-copied') ||
              copyBtn.classList.contains('is-copy-error'),
            status: copyBtn.querySelector('[data-copy-status]')?.textContent || '',
          };
        } else {
          out.copy = { found: false };
        }

        out.nav = [...document.querySelectorAll('.nav a')].map((a) => ({
          href: a.getAttribute('href'),
          text: a.textContent.trim(),
        }));

        const pe = {
          theme: getComputedStyle(themeBtn).pointerEvents,
          chip: tierChip ? getComputedStyle(tierChip).pointerEvents : null,
          stateBtn: targetBtn ? getComputedStyle(targetBtn).pointerEvents : null,
          copy: copyBtn ? getComputedStyle(copyBtn).pointerEvents : null,
        };
        out.pointerEvents = pe;
        out.blocked = Object.values(pe).some((v) => v === 'none');

        const hero = document.querySelector('[data-autocycle]');
        const pill = document.querySelector('[data-state-pill]');
        const heroState1 = hero?.getAttribute('state');
        await new Promise((r) => setTimeout(r, 2800));
        const heroState2 = hero?.getAttribute('state');
        out.heroCycle = {
          state1: heroState1,
          state2: heroState2,
          pill: pill?.textContent || '',
          cycling: heroState1 !== heroState2,
        };

        return out;
      })()`,
    );
    client.close();
    console.log('  ✔ home interactions measured');
  }

  // --- DETAIL ---
  {
    const client = await openPage(dbgPort, '/loaders/pulse-orb', errors, 'detail');
    await waitReady(
      client,
      'document.readyState === "complete" && !!document.querySelector("[data-set-state]") && customElements.get("orbux-pulse-orb") != null',
      'detail',
    );
    report.detail = await evaluate(
      client,
      `(async () => {
        const out = {};
        const scope = document.querySelector('[data-loader-scope]') || document;
        const loader = scope.querySelector('[data-orbux]');
        const streaming = document.querySelector('[data-set-state="streaming"]');
        streaming?.click();
        await new Promise((r) => setTimeout(r, 60));
        out.state = {
          clicked: 'streaming',
          attr: loader?.getAttribute('state'),
          data: loader?.getAttribute('data-state'),
          active: !!streaming?.classList.contains('is-active'),
          works: loader?.getAttribute('state') === 'streaming',
        };

        const size = document.querySelector('[data-control="size"]');
        if (size) {
          size.value = '120';
          size.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise((r) => setTimeout(r, 40));
          out.size = {
            works: loader?.style.getPropertyValue('--orbux-size') === '120px',
            cssVar: loader?.style.getPropertyValue('--orbux-size'),
          };
        }

        const speed = document.querySelector('[data-control="speed"]');
        if (speed) {
          speed.value = '1.5';
          speed.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise((r) => setTimeout(r, 40));
          out.speed = {
            works: loader?.getAttribute('speed') === '1.5',
            attr: loader?.getAttribute('speed'),
          };
        }

        const color = document.querySelector('[data-control="color"]');
        if (color) {
          color.value = '#ff0000';
          color.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise((r) => setTimeout(r, 40));
          out.color = {
            works: loader?.style.getPropertyValue('--orbux-color') === '#ff0000',
            cssVar: loader?.style.getPropertyValue('--orbux-color'),
          };
        }

        const progress = document.querySelector('[data-control="progress"]');
        if (progress) {
          progress.value = '0.5';
          progress.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise((r) => setTimeout(r, 40));
          out.progress = {
            present: true,
            works: loader?.getAttribute('progress') === '0.5',
            attr: loader?.getAttribute('progress'),
          };
        } else {
          out.progress = { present: false };
        }

        const copyHtml = document.querySelector('[data-copy-html]');
        out.copyHtml = {
          found: !!copyHtml,
          prepared: !!copyHtml?.querySelector('[data-copy-label]'),
        };
        if (copyHtml) {
          copyHtml.click();
          await new Promise((r) => setTimeout(r, 500));
          out.copyHtml.feedback =
            copyHtml.classList.contains('has-copy-result') ||
            copyHtml.classList.contains('is-copied') ||
            copyHtml.classList.contains('is-copy-error');
          out.copyHtml.status = copyHtml.querySelector('[data-copy-status]')?.textContent || '';
        }

        const dl = document.querySelector('[data-download-html]');
        out.download = { found: !!dl, href: dl?.getAttribute('href') || '' };

        return out;
      })()`,
    );
    client.close();
    console.log('  ✔ detail page controls measured');
  }

  // --- CATALOG ---
  {
    const client = await openPage(dbgPort, '/catalog/1', errors, 'catalog');
    await waitReady(
      client,
      'document.readyState === "complete" && !!document.querySelector("[data-filter-bar]")',
      'catalog',
    );
    report.catalog = await evaluate(
      client,
      `(async () => {
        const cards = [...document.querySelectorAll('[data-card]')];
        const tierChip =
          document.querySelector('[data-filter-tier="css"]') ||
          document.querySelector('[data-filter-tier]:not([data-filter-tier="all"])');
        const useCaseChip = document.querySelector(
          '[data-filter-usecase]:not([data-filter-usecase="all"])',
        );
        const before = cards.filter((c) => !c.hidden).length;
        tierChip?.click();
        await new Promise((r) => setTimeout(r, 50));
        const afterTier = cards.filter((c) => !c.hidden).length;
        const tierOk = cards
          .filter((c) => !c.hidden)
          .every((c) => c.dataset.tier === tierChip?.dataset.filterTier);
        useCaseChip?.click();
        await new Promise((r) => setTimeout(r, 50));
        const afterBoth = cards.filter((c) => !c.hidden).length;

        const card = document.querySelector('[data-card]:not([hidden])');
        const doneBtn =
          card?.querySelector('[data-set-state="done"]') || card?.querySelector('[data-set-state]');
        const loader = card?.querySelector('[data-orbux]');
        doneBtn?.click();
        await new Promise((r) => setTimeout(r, 50));

        return {
          before,
          afterTier,
          afterBoth,
          tierFilterWorks: !!tierChip && tierOk && afterTier <= before && afterTier > 0,
          useCaseChipFound: !!useCaseChip,
          useCaseActive: !!useCaseChip?.classList.contains('is-active'),
          stateWorks: loader?.getAttribute('state') === doneBtn?.dataset.setState,
        };
      })()`,
    );
    client.close();
    console.log('  ✔ catalog filters measured');
  }

  // --- DOCS ---
  {
    const client = await openPage(dbgPort, '/docs', errors, 'docs');
    await waitReady(
      client,
      'document.readyState === "complete" && document.querySelectorAll("[data-copy-target]").length > 0',
      'docs',
    );
    report.docs = await evaluate(
      client,
      `(async () => {
        const btns = [...document.querySelectorAll('[data-copy-target]')];
        const prepared = btns.filter((b) => b.querySelector('[data-copy-label]')).length;
        const first = btns[0];
        first?.click();
        await new Promise((r) => setTimeout(r, 150));
        return {
          count: btns.length,
          prepared,
          feedback:
            !!first &&
            (first.classList.contains('has-copy-result') ||
              first.classList.contains('is-copied') ||
              first.classList.contains('is-copy-error')),
          status: first?.querySelector('[data-copy-status]')?.textContent || '',
        };
      })()`,
    );
    client.close();
    console.log('  ✔ docs copy buttons measured');
  }

  // Assertions
  try {
    assert(report.home.themeToggle.changed, 'Theme toggle did not change document theme');
    assert(!report.home.blocked, 'Interactive controls have pointer-events: none');
    assert(report.home.filter.tierFilterHidesOthers, 'Home tier filter did not hide non-matching cards');
    assert(report.home.filter.allRestores, 'Home "All" filter did not restore all cards');
    assert(report.home.stateSwitch.works, 'Home state switch buttons did not update loader state');
    assert(report.home.copy.prepared, 'Copy buttons were not prepared with dual labels');
    assert(report.home.copy.feedback, 'Copy button click produced no visual feedback');
    assert(report.home.heroCycle.cycling, 'Hero autocycle is not advancing states');
    assert(report.home.nav.length >= 5, 'Primary nav links missing');
    console.log('  ✔ home: theme, filter, state, copy, hero, nav');
  } catch (error) {
    failures.push(error.message);
    console.error('  ✖ home:', error.message);
  }

  try {
    assert(report.detail.state.works, 'Detail state button did not set streaming');
    assert(report.detail.size?.works, 'Detail size control did not apply --orbux-size');
    assert(report.detail.speed?.works, 'Detail speed control did not set speed attribute');
    assert(report.detail.color?.works, 'Detail color control did not apply --orbux-color');
    assert(report.detail.copyHtml.found && report.detail.copyHtml.prepared, 'Detail copy HTML not ready');
    assert(report.detail.copyHtml.feedback, 'Detail copy HTML produced no feedback');
    assert(report.detail.download.found, 'Detail download HTML link missing');
    console.log('  ✔ detail: state, size, speed, color, copy, download');
  } catch (error) {
    failures.push(error.message);
    console.error('  ✖ detail:', error.message);
  }

  try {
    assert(report.catalog.tierFilterWorks, 'Catalog tier filter failed');
    assert(report.catalog.useCaseChipFound, 'Catalog use-case chips missing');
    assert(report.catalog.useCaseActive, 'Catalog use-case chip did not activate');
    assert(report.catalog.stateWorks, 'Catalog card state switch failed');
    console.log('  ✔ catalog: tier filter, use-case filter, state switch');
  } catch (error) {
    failures.push(error.message);
    console.error('  ✖ catalog:', error.message);
  }

  try {
    assert(report.docs.count > 0, 'Docs has no copy buttons');
    assert(report.docs.prepared === report.docs.count, 'Not all docs copy buttons prepared');
    assert(report.docs.feedback, 'Docs copy click produced no feedback');
    console.log('  ✔ docs: copy buttons');
  } catch (error) {
    failures.push(error.message);
    console.error('  ✖ docs:', error.message);
  }

  // Clipboard may fail in headless without permission — "Copy failed" still counts as feedback.
  // Flag if we got unexpected errors that aren't clipboard-related.
  const serious = errors.filter(
    (e) => !/clipboard|NotAllowedError|Document is not focused/i.test(e),
  );
  if (serious.length) {
    failures.push(`Browser errors: ${serious.join('; ')}`);
    console.error('  ✖ runtime errors:', serious.join('; '));
  }

  console.log('\n--- report ---');
  console.log(JSON.stringify(report, null, 2));

  if (failures.length) {
    console.error(`\n✖ UI click verification failed (${failures.length}):`);
    for (const f of failures) console.error('  -', f);
    process.exitCode = 1;
  } else {
    console.log('\n\x1b[32m✔ UI clicks and interface interactions verified\x1b[0m');
  }
} finally {
  child.kill();
  await delay(250);
  await new Promise((resolve) => server.close(() => resolve()));
  try {
    await rm(profile, { recursive: true, force: true });
  } catch {
    // ignore profile cleanup issues on Windows
  }
}
