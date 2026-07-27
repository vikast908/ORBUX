#!/usr/bin/env node
/**
 * Broad UI/UX interaction audit for the OrbUX gallery.
 * Covers: theme, filters, state chips, copy, download, sliders, color,
 * catalog facets, lab, matrix, docs copy feedback visibility.
 */
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const dist = path.join(ROOT, 'apps', 'site', 'dist');
const port = 4330;
const host = '127.0.0.1';
const BASE = `http://${host}:${port}`;

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    path.join(process.env.PROGRAMFILES ?? '', 'Google/Chrome/Application/chrome.exe'),
    path.join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/Application/chrome.exe'),
  ].filter(Boolean);
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  throw new Error('Chrome not found');
}

const server = http.createServer((req, res) => {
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
    res.end('nf');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const types = {
    '.html': 'text/html;charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
  };
  res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
  createReadStream(filePath).pipe(res);
});
await new Promise((r) => server.listen(port, host, r));

const chrome = await findChrome();
const profile = await mkdtemp(path.join(os.tmpdir(), 'orbux-audit-'));
const child = spawn(
  chrome,
  [
    '--headless=new',
    '--no-first-run',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--window-size=1440,1200',
  ],
  { stdio: 'ignore', windowsHide: true },
);

function makeClient(url) {
  const s = new WebSocket(url);
  let id = 1;
  const pending = new Map();
  const ready = new Promise((res, rej) => {
    s.addEventListener('open', res, { once: true });
    s.addEventListener('error', rej, { once: true });
  });
  s.addEventListener('message', (m) => {
    const p = JSON.parse(m.data);
    if (p.id) {
      const e = pending.get(p.id);
      pending.delete(p.id);
      if (p.error) e.reject(new Error(p.error.message));
      else e.resolve(p.result);
    }
  });
  return {
    ready,
    send(method, params = {}) {
      const i = id++;
      s.send(JSON.stringify({ id: i, method, params }));
      return new Promise((res, rej) => pending.set(i, { resolve: res, reject: rej }));
    },
    close() {
      s.close();
    },
  };
}

async function evaluate(client, expression) {
  const r = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
}

async function waitPort() {
  const file = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100; i++) {
    try {
      const [p] = (await readFile(file, 'utf8')).split(/\r?\n/);
      if (p) return Number(p);
    } catch {
      // retry
    }
    await delay(50);
  }
  throw new Error('no port');
}

async function open(dbgPort, urlPath) {
  const target = await fetch(
    `http://127.0.0.1:${dbgPort}/json/new?${encodeURIComponent(BASE + urlPath)}`,
    { method: 'PUT' },
  ).then((r) => r.json());
  const client = makeClient(target.webSocketDebuggerUrl);
  await client.ready;
  await client.send('Runtime.enable');
  await client.send('Page.enable');
  return client;
}

async function waitReady(client, check, label) {
  for (let i = 0; i < 100; i++) {
    if (await evaluate(client, check)) return;
    await delay(50);
  }
  throw new Error(`not ready: ${label}`);
}

const failures = [];
const report = {};

try {
  const dbgPort = await waitPort();

  // HOME
  {
    const client = await open(dbgPort, '/');
    await waitReady(
      client,
      'document.readyState==="complete" && !!document.querySelector("[data-theme-toggle]")',
      'home',
    );
    report.home = await evaluate(
      client,
      `(async () => {
        const out = {};
        const theme = document.querySelector('[data-theme-toggle]');
        const before = document.documentElement.dataset.theme || 'light';
        theme.click();
        await new Promise((r) => setTimeout(r, 40));
        out.theme = document.documentElement.dataset.theme !== before;
        theme.click();

        const canvas = document.querySelector('[data-filter-tier="canvas"]');
        const all = document.querySelector('[data-filter-tier="all"]');
        const cards = [...document.querySelectorAll('[data-card]')];
        canvas.click();
        await new Promise((r) => setTimeout(r, 40));
        const vis = cards.filter((c) => getComputedStyle(c).display !== 'none');
        out.filter =
          vis.length > 0 &&
          vis.length < cards.length &&
          vis.every((c) => c.dataset.tier === 'canvas') &&
          canvas.classList.contains('is-active') &&
          canvas.getAttribute('aria-pressed') === 'true';
        all.click();

        const card = document.querySelector('[data-card]');
        const err = card.querySelector('[data-set-state="error"]') || card.querySelector('[data-set-state]');
        const loader = card.querySelector('[data-orbux]');
        err.click();
        await new Promise((r) => setTimeout(r, 40));
        out.state =
          loader.getAttribute('state') === err.dataset.setState &&
          err.classList.contains('is-active') &&
          err.getAttribute('aria-pressed') === 'true';

        const copy = card.querySelector('[data-copy-target]');
        copy.click();
        await new Promise((r) => setTimeout(r, 200));
        const status = copy.querySelector('[data-copy-status]');
        out.copy =
          copy.classList.contains('has-copy-result') &&
          Number(getComputedStyle(status).opacity) > 0.9 &&
          !!status.textContent;

        // pointer-events on interactive controls
        out.pointerOk = [theme, canvas, err, copy].every(
          (el) => getComputedStyle(el).pointerEvents !== 'none',
        );
        return out;
      })()`,
    );
    client.close();
    try {
      assert(report.home.theme, 'home theme');
      assert(report.home.filter, 'home filter');
      assert(report.home.state, 'home state + aria-pressed');
      assert(report.home.copy, 'home copy feedback visible');
      assert(report.home.pointerOk, 'home pointer-events');
      console.log('  ✔ home');
    } catch (e) {
      failures.push(e.message);
      console.error('  ✖', e.message, report.home);
    }
  }

  // DETAIL controls
  {
    const client = await open(dbgPort, '/loaders/pulse-orb');
    await waitReady(
      client,
      '!!document.querySelector("[data-control=size]") && customElements.get("orbux-pulse-orb")',
      'detail',
    );
    report.detail = await evaluate(
      client,
      `(async () => {
        const out = {};
        const loader = document.querySelector('[data-orbux]');
        const streaming = document.querySelector('[data-set-state="streaming"]');
        streaming.click();
        await new Promise((r) => setTimeout(r, 40));
        out.state = loader.getAttribute('state') === 'streaming' && streaming.classList.contains('is-active');

        const size = document.querySelector('[data-control="size"]');
        size.value = '140';
        size.dispatchEvent(new Event('input', { bubbles: true }));
        out.size = loader.style.getPropertyValue('--orbux-size') === '140px';

        const speed = document.querySelector('[data-control="speed"]');
        speed.value = '2';
        speed.dispatchEvent(new Event('input', { bubbles: true }));
        out.speed = loader.getAttribute('speed') === '2';

        const color = document.querySelector('[data-control="color"]');
        color.value = '#00ff00';
        color.dispatchEvent(new Event('input', { bubbles: true }));
        color.dispatchEvent(new Event('change', { bubbles: true }));
        out.color = loader.style.getPropertyValue('--orbux-color') === '#00ff00';

        const color2 = document.querySelector('[data-control="color2"]');
        if (color2) {
          color2.value = '#0000ff';
          color2.dispatchEvent(new Event('input', { bubbles: true }));
          out.color2 = loader.style.getPropertyValue('--orbux-color-2') === '#0000ff';
        } else out.color2 = true;

        const progress = document.querySelector('[data-control="progress"]');
        if (progress) {
          progress.value = '0.42';
          progress.dispatchEvent(new Event('input', { bubbles: true }));
          const applied = loader.getAttribute('progress') === '0.42';
          progress.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
          await new Promise((r) => setTimeout(r, 20));
          const cleared = !loader.hasAttribute('progress');
          const outEl = progress.closest('.control-group')?.querySelector('[data-control-value]');
          out.progress = applied && cleared && outEl?.textContent === 'off';
        } else out.progress = true;

        // Copy HTML feedback visible
        const copyHtml = document.querySelector('[data-copy-html]');
        copyHtml.click();
        await new Promise((r) => setTimeout(r, 500));
        const st = copyHtml.querySelector('[data-copy-status]');
        out.copyHtml =
          copyHtml.classList.contains('has-copy-result') &&
          Number(getComputedStyle(st).opacity) > 0.9 &&
          !!st.textContent;

        // Copy HTML success styles exist (check computed when forced)
        copyHtml.classList.remove('is-copy-error');
        copyHtml.classList.add('has-copy-result', 'is-copied');
        st.textContent = '✓ Copied';
        await new Promise((r) => setTimeout(r, 80));
        out.copyHtmlSuccessStyle =
          Number(getComputedStyle(st).opacity) > 0.9 &&
          Number(getComputedStyle(copyHtml.querySelector('[data-copy-label]')).opacity) < 0.1;

        // Download feedback path
        const dl = document.querySelector('[data-download-html]');
        out.downloadFound = !!dl;
        dl?.click();
        await new Promise((r) => setTimeout(r, 500));
        out.downloadFeedback =
          !!dl &&
          (dl.classList.contains('is-download-done') ||
            dl.classList.contains('is-download-error') ||
            /Saved|Open|Download|HTML/.test(dl.textContent || ''));

        return out;
      })()`,
    );
    client.close();
    try {
      assert(report.detail.state, 'detail state');
      assert(report.detail.size, 'detail size slider');
      assert(report.detail.speed, 'detail speed slider');
      assert(report.detail.color, 'detail color picker');
      assert(report.detail.color2, 'detail color2 picker');
      assert(report.detail.progress, 'detail progress + dblclick clear');
      assert(report.detail.copyHtml, 'detail copy HTML visible feedback');
      assert(report.detail.copyHtmlSuccessStyle, 'detail copy HTML success styles');
      assert(report.detail.downloadFound, 'detail download link');
      assert(report.detail.downloadFeedback, 'detail download feedback');
      console.log('  ✔ detail controls');
    } catch (e) {
      failures.push(e.message);
      console.error('  ✖', e.message, report.detail);
    }
  }

  // CATALOG dual filters (must not leave display:none stuck)
  {
    const client = await open(dbgPort, '/catalog/1');
    await waitReady(client, '!!document.querySelector("[data-filter-bar]")', 'catalog');
    report.catalog = await evaluate(
      client,
      `(async () => {
        const cards = [...document.querySelectorAll('[data-card]')];
        const tier = document.querySelector('[data-filter-tier="css-svg"], [data-filter-tier]:not([data-filter-tier="all"])');
        const use = document.querySelector('[data-filter-usecase]:not([data-filter-usecase="all"])');
        const allTier = document.querySelector('[data-filter-tier="all"]');
        const allUse = document.querySelector('[data-filter-usecase="all"]');
        const before = cards.filter((c) => !c.hidden).length;
        tier?.click();
        await new Promise((r) => setTimeout(r, 40));
        use?.click();
        await new Promise((r) => setTimeout(r, 40));
        const mid = cards.filter((c) => !c.hidden).length;
        // Ensure no card is stuck with display:none while not hidden
        const stuck = cards.filter((c) => !c.hidden && c.style.display === 'none').length;
        allTier?.click();
        allUse?.click();
        await new Promise((r) => setTimeout(r, 40));
        const after = cards.filter((c) => !c.hidden).length;
        const stuckAfter = cards.filter((c) => !c.hidden && getComputedStyle(c).display === 'none').length;
        return {
          before,
          mid,
          after,
          stuck,
          stuckAfter,
          narrowed: mid < before,
          restored: after === before,
        };
      })()`,
    );
    client.close();
    try {
      assert(report.catalog.narrowed, 'catalog filters narrow');
      assert(report.catalog.restored, 'catalog filters restore');
      assert(report.catalog.stuck === 0 && report.catalog.stuckAfter === 0, 'catalog no stuck display:none');
      console.log('  ✔ catalog filters');
    } catch (e) {
      failures.push(e.message);
      console.error('  ✖', e.message, report.catalog);
    }
  }

  // LAB
  {
    const client = await open(dbgPort, '/lab');
    await waitReady(client, '!!document.querySelector("[data-lab-state]")', 'lab');
    report.lab = await evaluate(
      client,
      `(async () => {
        const done = document.querySelector('[data-lab-state="done"]');
        done.click();
        await new Promise((r) => setTimeout(r, 40));
        const loaders = [...document.querySelectorAll('[data-lab-loader]')];
        const stateOk =
          done.classList.contains('is-active') &&
          done.getAttribute('aria-pressed') === 'true' &&
          loaders.every((el) => el.getAttribute('state') === 'done');

        const range = document.querySelector('[data-lab-progress]');
        const toggle = document.querySelector('[data-lab-progress-toggle]');
        // Slider should auto-enable determinate
        range.value = '80';
        range.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 40));
        const capable = loaders.filter((el) => el.hasAttribute('data-progress-capable'));
        const progressOk =
          toggle.classList.contains('is-active') &&
          capable.length > 0 &&
          capable.every((el) => el.getAttribute('progress') === '0.8');

        toggle.click();
        await new Promise((r) => setTimeout(r, 40));
        const cleared = capable.every((el) => !el.hasAttribute('progress'));

        return { stateOk, progressOk, cleared, capable: capable.length };
      })()`,
    );
    client.close();
    try {
      assert(report.lab.stateOk, 'lab state active styling');
      assert(report.lab.progressOk, 'lab progress slider auto-enables determinate');
      assert(report.lab.cleared, 'lab progress toggle clears');
      console.log('  ✔ lab');
    } catch (e) {
      failures.push(e.message);
      console.error('  ✖', e.message, report.lab);
    }
  }

  // MATRIX
  {
    const client = await open(dbgPort, '/matrix');
    await waitReady(client, '!!document.querySelector("[data-matrix-state]")', 'matrix');
    report.matrix = await evaluate(
      client,
      `(async () => {
        const err = document.querySelector('[data-matrix-state="error"]');
        err.click();
        await new Promise((r) => setTimeout(r, 40));
        const loaders = [...document.querySelectorAll('[data-matrix-loader]')];
        return {
          active: err.classList.contains('is-active') && err.getAttribute('aria-pressed') === 'true',
          applied: loaders.length > 0 && loaders.every((el) => el.getAttribute('state') === 'error'),
        };
      })()`,
    );
    client.close();
    try {
      assert(report.matrix.active && report.matrix.applied, 'matrix state chips');
      console.log('  ✔ matrix');
    } catch (e) {
      failures.push(e.message);
      console.error('  ✖', e.message, report.matrix);
    }
  }

  // DOCS copy feedback
  {
    const client = await open(dbgPort, '/docs');
    await waitReady(client, 'document.querySelectorAll("[data-copy-target]").length > 0', 'docs');
    report.docs = await evaluate(
      client,
      `(async () => {
        const btn = document.querySelector('[data-copy-target]');
        btn.click();
        await new Promise((r) => setTimeout(r, 200));
        const st = btn.querySelector('[data-copy-status]');
        return {
          visible:
            btn.classList.contains('has-copy-result') &&
            Number(getComputedStyle(st).opacity) > 0.9 &&
            !!st.textContent,
        };
      })()`,
    );
    client.close();
    try {
      assert(report.docs.visible, 'docs copy feedback');
      console.log('  ✔ docs');
    } catch (e) {
      failures.push(e.message);
      console.error('  ✖', e.message, report.docs);
    }
  }

  console.log('\n--- report ---');
  console.log(JSON.stringify(report, null, 2));
  if (failures.length) {
    console.error(`\n✖ ${failures.length} failure(s)`);
    process.exitCode = 1;
  } else {
    console.log('\n\x1b[32m✔ UI/UX audit passed\x1b[0m');
  }
} finally {
  child.kill();
  await delay(200);
  await new Promise((r) => server.close(() => r()));
  try {
    await rm(profile, { recursive: true, force: true });
  } catch {
    // ignore
  }
}
