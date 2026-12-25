#!/usr/bin/env node
/**
 * Headless UI click verification for the OrbUX gallery.
 * Serves apps/site/dist and exercises theme, state dock, stage, controls, copy.
 */
import {
  assert,
  evaluate,
  launchChrome,
  openPage as openTab,
  serveDist,
  waitReady,
} from './lib/chrome-harness.mjs';

const port = Number(process.env.ORBUX_UI_PORT || 4321);
const BASE = `http://127.0.0.1:${port}`;

const failures = [];
const errors = [];
const report = {};

const stopServer = await serveDist(port);
console.log(`  · serving gallery at ${BASE}`);
const browser = await launchChrome().catch(async (error) => {
  await stopServer();
  throw error;
});
const openPage = (urlPath) => openTab(browser.port, BASE + urlPath, errors);

try {
  // --- HOME ---
  {
    const client = await openPage('/');
    await waitReady(
      client,
      '!!document.querySelector("[data-theme-toggle]") && customElements.get("orbux-pulse-orb") != null',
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

        // Measure the run before any click: choosing a state stops it.
        const word = document.querySelector('[data-state-word]');
        const hero = document.querySelector('[data-autocycle]');
        const heroState1 = hero?.getAttribute('state');
        await new Promise((r) => setTimeout(r, 2800));
        const heroState2 = hero?.getAttribute('state');
        out.heroCycle = {
          state1: heroState1,
          state2: heroState2,
          word: word?.textContent,
          cycling: heroState1 !== heroState2 && word?.textContent === heroState2,
        };

        const loaders = () => [...document.querySelectorAll('[data-orbux]')];
        const errorBtn = document.querySelector('[data-dock] [data-set-state="error"]');
        errorBtn.click();
        await new Promise((r) => setTimeout(r, 60));
        out.dock = {
          loaders: loaders().length,
          allFollow: loaders().every((el) => el.dataset.state === 'error'),
          active: errorBtn.classList.contains('is-active') && errorBtn.getAttribute('aria-pressed') === 'true',
          page: document.documentElement.dataset.agentState,
        };
        await new Promise((r) => setTimeout(r, 2800));
        out.dock.held = hero.getAttribute('state') === 'error';

        const pick = document.querySelector('[data-stage-pick="orbux-soap-bubble"]');
        pick.click();
        const staged = document.querySelector('[data-stage-orb] [data-orbux]');
        out.stage = {
          swapped: staged.localName === 'orbux-soap-bubble' && staged.getAttribute('state') === 'error',
          pressed: document.querySelectorAll('[data-stage-pick][aria-pressed="true"]').length,
        };

        // Nothing between an orb and the page may paint: orbs are transparent objects.
        const panels = [...document.querySelectorAll('[data-orbux]')].flatMap((orb) => {
          const found = [];
          for (let el = orb.parentElement; el && el !== document.body; el = el.parentElement) {
            const { backgroundColor, backgroundImage } = getComputedStyle(el);
            if (backgroundColor !== 'rgba(0, 0, 0, 0)' || backgroundImage !== 'none') found.push(el.className || el.localName);
          }
          return found;
        });
        out.panels = panels;

        const copyBtn = document.querySelector('[data-copy-target]');
        const prepared = !!copyBtn.querySelector('[data-copy-label]');
        copyBtn.click();
        await new Promise((r) => setTimeout(r, 150));
        out.copy = {
          prepared,
          feedback: copyBtn.classList.contains('has-copy-result'),
          status: copyBtn.querySelector('[data-copy-status]')?.textContent || '',
        };

        out.nav = [...document.querySelectorAll('.nav a')].map((a) => ({
          href: a.getAttribute('href'),
          text: a.textContent.trim(),
        }));

        const pe = [themeBtn, errorBtn, pick, copyBtn].map((el) => getComputedStyle(el).pointerEvents);
        out.blocked = pe.includes('none');

        return out;
      })()`,
    );
    client.close();
    console.log('  ✔ home interactions measured');
  }

  // --- DETAIL ---
  {
    const client = await openPage('/loaders/pulse-orb');
    await waitReady(
      client,
      '!!document.querySelector("[data-set-state]") && customElements.get("orbux-pulse-orb") != null',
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
          // The button fetches the demo first, so its feedback can take a moment.
          for (let i = 0; i < 100 && !copyHtml.classList.contains('has-copy-result'); i++)
            await new Promise((r) => setTimeout(r, 50));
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

  // --- COLLECTION ---
  {
    const client = await openPage('/collection');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await waitReady(client, 'customElements.get("orbux-pulse-orb") != null', 'collection');
    report.shelf = await evaluate(
      client,
      `(async () => {
        const items = [...document.querySelectorAll('[data-shelf-item]')];
        const loaders = items.map((item) => item.querySelector('[data-orbux]'));
        const boxes = loaders.map((el) => el.getBoundingClientRect());
        const overlaps = boxes.some((a, i) => boxes.some((b, j) => j > i &&
          a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
        document.querySelector('[data-dock] [data-set-state="error"]').click();
        // Orbs load on demand, so some arrive after the click. They must take the new state too.
        for (let i = 0; i < 100 && !loaders.every((el) => el.dataset.state === 'error'); i++)
          await new Promise((r) => setTimeout(r, 50));
        return {
          count: items.length,
          groups: document.querySelectorAll('.shelf-group h2').length,
          overlaps,
          allFollow: loaders.every((el) => el.dataset.state === 'error'),
        };
      })()`,
    );
    // Scroll the whole page: every orb must have drawn something by the time it is seen.
    report.shelf.blank = await evaluate(
      client,
      `(async () => {
        const blank = [];
        for (const item of document.querySelectorAll('[data-shelf-item]')) {
          item.scrollIntoView({ block: 'center', behavior: 'instant' });
          const painted = () => {
            const canvas = item.querySelector('[data-orbux]').shadowRoot?.querySelector('canvas');
            if (!canvas?.width) return false;
            const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
            return data.some((value, i) => i % 4 === 3 && value > 40);
          };
          let ok = false;
          for (let i = 0; i < 100 && !(ok = painted()); i++) await new Promise((r) => setTimeout(r, 50));
          if (!ok) blank.push(item.dataset.shelfItem);
        }
        return blank;
      })()`,
    );
    client.close();
    const page = await (await fetch(`${BASE}/collection`)).text();
    const links = [...new Set(page.match(/\/loaders\/[a-z0-9-]+/g))];
    const broken = [];
    for (const link of links) {
      const response = await fetch(BASE + link);
      if (!response.ok || !(await response.text()).includes('href="/collection"'))
        broken.push(link);
    }
    // Pages the collection replaced still lead somewhere.
    for (const old of ['/matrix', '/catalog/1', '/catalog/6']) {
      const response = await fetch(BASE + old);
      if (!response.ok || !(await response.text()).includes('/collection')) broken.push(old);
    }
    report.collection = { links: links.length, broken };
    console.log('  ✔ collection links measured');
  }

  // --- DOCS ---
  {
    const client = await openPage('/docs');
    await waitReady(client, 'document.querySelectorAll("[data-copy-target]").length > 0', 'docs');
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
    assert(report.home.dock.allFollow, 'The dock did not set every loader on the page');
    assert(report.home.dock.active, 'The dock did not mark the chosen state');
    assert(report.home.dock.page === 'error', 'The page tint did not follow the state');
    assert(report.home.dock.held, 'The example run overrode a state the visitor chose');
    assert(report.home.stage.swapped, 'Picking an orb did not put it on stage in the same state');
    assert(report.home.stage.pressed === 1, 'More than one orb is marked as on stage');
    assert(!report.home.panels.length, `Painted behind an orb: ${report.home.panels.join(', ')}`);
    assert(report.home.copy.prepared, 'Copy buttons were not prepared with dual labels');
    assert(report.home.copy.feedback, 'Copy button click produced no visual feedback');
    assert(report.home.heroCycle.cycling, 'Hero autocycle is not advancing states');
    assert(report.home.nav.length >= 3, 'Primary nav links missing');
    console.log('  ✔ home: theme, dock, stage, transparency, copy, run, nav');
  } catch (error) {
    failures.push(error.message);
    console.error('  ✖ home:', error.message);
  }

  try {
    assert(report.detail.state.works, 'Detail state button did not set streaming');
    assert(report.detail.size?.works, 'Detail size control did not apply --orbux-size');
    assert(report.detail.speed?.works, 'Detail speed control did not set speed attribute');
    assert(report.detail.color?.works, 'Detail color control did not apply --orbux-color');
    assert(
      report.detail.copyHtml.found && report.detail.copyHtml.prepared,
      'Detail copy HTML not ready',
    );
    assert(report.detail.copyHtml.feedback, 'Detail copy HTML produced no feedback');
    assert(report.detail.download.found, 'Detail download HTML link missing');
    console.log('  ✔ detail: state, size, speed, color, copy, download');
  } catch (error) {
    failures.push(error.message);
    console.error('  ✖ detail:', error.message);
  }

  try {
    assert(report.shelf.count > 0, 'The collection page is empty');
    assert(
      report.collection.links === report.shelf.count,
      'A loader in the collection has no page',
    );
    assert(report.shelf.groups === 5, 'The collection is missing a group');
    assert(!report.shelf.blank.length, `Nothing drawn for ${report.shelf.blank.join(', ')}`);
    assert(!report.shelf.overlaps, 'Loaders overlap on the collection page');
    assert(report.shelf.allFollow, 'The dock did not set every loader in the collection');
    assert(!report.collection.broken.length, `Broken: ${report.collection.broken.join(', ')}`);
    console.log('  ✔ collection: links and redirects');
  } catch (error) {
    failures.push(error.message);
    console.error('  ✖ collection:', error.message);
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
  await browser.close();
  await stopServer();
}
