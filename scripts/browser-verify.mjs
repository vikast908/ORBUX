#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import {
  assert,
  evaluate,
  launchChrome,
  openPage,
  serveDist,
  waitReady,
} from './lib/chrome-harness.mjs';

const BASE_URL = process.env.ORBUX_BASE_URL ?? 'http://127.0.0.1:4321';
const registry = JSON.parse(
  await readFile(new URL('../registry/registry.json', import.meta.url), 'utf8'),
);
const preflightCss = await readFile(
  new URL('../packages/loaders/preflight.css', import.meta.url),
  'utf8',
);
const expectedLoaders = registry.loaders.length;
const expectedWebgl = registry.loaders.filter((loader) => loader.tier === 'webgl').length;
const expectedProgress = registry.loaders.filter((loader) => loader.supportsProgress).length;

const stopServer = await ensureServer(`${BASE_URL}/lab`);

try {
  await runPass('normal', []);
  await runPass('reduced fallback', ['--disable-webgl', '--force-prefers-reduced-motion=reduce']);
  console.log('\x1b[32m✔ browser: loader lab contract verified\x1b[0m');
} finally {
  await stopServer?.();
}

async function runPass(name, extraArgs) {
  const browser = await launchChrome(extraArgs);

  try {
    const errors = [];
    const client = await openPage(browser.port, `${BASE_URL}/lab`, errors);
    await waitReady(client, 'customElements.get("orbux-pulse-orb")', 'lab');

    const result = await evaluate(
      client,
      `(async () => {
        const elements = [...document.querySelectorAll('[data-lab-loader]')];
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
        // All WebGL loaders draw through one context, so losing it takes every one down.
        const shaders = elements.filter((element) => element.program);
        const extension = shaders[0]?.gl.getExtension('WEBGL_lose_context');
        if (extension) {
          extension.loseContext();
          await new Promise((resolve) => setTimeout(resolve, 60));
          extension.restoreContext();
          for (let i = 0; i < 200 && shaders.some((element) => !element.program); i++) {
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
          contextRecovery = shaders.every((element) => element.program);
        }
        return {
          count: elements.length,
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
    await verifyRendering(client, name);
    assert(errors.length === 0, `${name}: ${errors.join('; ')}`);
    client.close();
    console.log(`  ✔ ${name}`);
  } finally {
    await browser.close();
  }
}

/** Visual contracts that need real layout, animation, and WebGL. */
async function verifyRendering(client, name) {
  const result = await evaluate(
    client,
    `(async (preflightCss) => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const elements = [...document.querySelectorAll('[data-lab-loader]')];

      // Terminal states must be static.
      const looping = [];
      for (const element of elements) element.removeAttribute('progress');
      for (const state of ['done', 'error', 'cancelled']) {
        for (const element of elements) element.setAttribute('state', 'thinking');
        await wait(60);
        for (const element of elements) element.setAttribute('state', state);
        await wait(500);
        for (const element of elements) {
          const loops = element.shadowRoot
            .getAnimations()
            .filter((animation) => animation instanceof CSSAnimation);
          if (loops.length) looping.push(element.localName + ':' + state);
        }
      }

      // Preflight reserves exactly the box each loader has once it upgrades.
      const frame = document.createElement('iframe');
      frame.style.cssText = 'width:900px;height:900px';
      document.body.append(frame);
      const plain = frame.contentDocument;
      const sheet = plain.createElement('style');
      sheet.textContent = preflightCss;
      plain.head.append(sheet);
      const box = (doc, tag) => {
        const element = doc.createElement(tag);
        doc.body.append(element);
        const { width, height } = element.getBoundingClientRect();
        element.remove();
        return Math.round(width) + 'x' + Math.round(height);
      };
      const shifted = [];
      for (const { localName: tag } of elements) {
        if (box(plain, tag) !== box(document, tag)) shifted.push(tag);
      }
      frame.remove();

      // Browsers cap live WebGL contexts at about 16. Neither the loaders above nor
      // mounting and removing more may use them up and evict the ones on the page.
      for (let i = 0; i < 20; i++) {
        const passing = document.createElement('orbux-dot-globe');
        document.body.append(passing);
        await wait(20);
        passing.remove();
      }

      // Moving a loader in the DOM must not kill its WebGL program. Loaders compile when
      // they come near the screen, so move them all into view at once.
      const shaders = elements.filter(
        (element) => 'gl' in element && !element.shadowRoot.querySelector('[part="fallback"]'),
      );
      const inView = document.createElement('div');
      inView.style.cssText = 'position:fixed;inset:0;display:flex;flex-wrap:wrap';
      document.body.append(inView);
      inView.append(...shaders);
      for (let i = 0; i < 200 && shaders.some((element) => !element.program); i++) await wait(50);
      const deadShaders = shaders.filter(
        (element) => !element.program || element.gl.isContextLost(),
      ).length;

      return {
        looping,
        shifted,
        shaders: shaders.length,
        deadShaders,
      };
    })(${JSON.stringify(preflightCss)})`,
  );
  assert(!result.looping.length, `${name}: still animating after settling: ${result.looping}`);
  assert(!result.shifted.length, `${name}: preflight size differs for ${result.shifted}`);
  const drawable = name === 'reduced fallback' ? 0 : expectedWebgl;
  assert(result.shaders === drawable, `${name}: ${result.shaders} WebGL loaders could draw`);
  assert(result.deadShaders === 0, `${name}: WebGL loaders died after being moved`);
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

  const url = new URL(labUrl);
  const stop = await serveDist(Number(url.port || 4321), url.hostname);
  console.log(`  · started local gallery at ${url.origin} from apps/site/dist`);
  await assertReachable(labUrl);
  return stop;
}
