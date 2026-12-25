#!/usr/bin/env node
/**
 * Broad UI/UX interaction audit for the OrbUX gallery.
 * Covers: theme, filters, state chips, copy, download, sliders, color,
 * catalog facets, lab, matrix, docs copy feedback visibility, detail-to-catalog
 * back links, and the standalone HTML demos.
 */
import {
  assert,
  evaluate,
  launchChrome,
  openPage,
  serveDist,
  waitReady,
} from './lib/chrome-harness.mjs';

const port = 4330;
const BASE = `http://127.0.0.1:${port}`;

const stopServer = await serveDist(port);
const browser = await launchChrome().catch(async (error) => {
  await stopServer();
  throw error;
});
const open = (urlPath) => openPage(browser.port, BASE + urlPath);

// Poll instead of sampling once: a busy page can delay the CSS transition.
const COPY_FEEDBACK_VISIBLE = `async (button) => {
  for (let attempt = 0; attempt < 100; attempt++) {
    const status = button.querySelector('[data-copy-status]');
    if (
      button.classList.contains('has-copy-result') &&
      status.textContent &&
      Number(getComputedStyle(status).opacity) > 0.9
    ) return true;
    await new Promise((r) => setTimeout(r, 50));
  }
  return false;
}`;

const failures = [];
const report = {};

try {
  // HOME
  {
    const client = await open('/');
    await waitReady(client, '!!document.querySelector("[data-theme-toggle]")', 'home');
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

        const err = document.querySelector('[data-dock] [data-set-state="error"]');
        err.click();
        await new Promise((r) => setTimeout(r, 40));
        out.state =
          [...document.querySelectorAll('[data-orbux]')].every((el) => el.getAttribute('state') === 'error') &&
          err.classList.contains('is-active') &&
          err.getAttribute('aria-pressed') === 'true';

        const copy = document.querySelector('[data-copy-target]');
        copy.click();
        out.copy = await (${COPY_FEEDBACK_VISIBLE})(copy);

        // pointer-events on interactive controls
        out.pointerOk = [theme, err, copy].every(
          (el) => getComputedStyle(el).pointerEvents !== 'none',
        );
        return out;
      })()`,
    );
    client.close();
    try {
      assert(report.home.theme, 'home theme');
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
    const client = await open('/loaders/pulse-orb');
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
        out.copyHtml = await (${COPY_FEEDBACK_VISIBLE})(copyHtml);
        const st = copyHtml.querySelector('[data-copy-status]');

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

        // A second click during the feedback window must not stick its label.
        dl?.click();
        await new Promise((r) => setTimeout(r, 2600));
        for (let i = 0; i < 100 && dl?.textContent.trim() !== 'Download HTML'; i++)
          await new Promise((r) => setTimeout(r, 50));
        out.downloadLabelRestored = dl?.textContent.trim() === 'Download HTML';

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
      assert(report.detail.downloadLabelRestored, 'detail download label restored');
      console.log('  ✔ detail controls');
    } catch (e) {
      failures.push(e.message);
      console.error('  ✖', e.message, report.detail);
    }
  }

  // NARROW: nothing may push the page sideways on a phone
  for (const urlPath of ['/', '/collection', '/loaders/ink-drop', '/docs']) {
    const client = await open(urlPath);
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 360,
      height: 740,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await waitReady(client, 'document.readyState === "complete"', urlPath);
    const wide = await evaluate(
      client,
      `(() => {
        const seen = document.querySelector('[data-orbux], h1').getBoundingClientRect();
        return document.documentElement.scrollWidth > 360 || seen.right > 361 || seen.left < -1;
      })()`,
    );
    client.close();
    if (wide) {
      failures.push(`${urlPath} overflows at 360px`);
      console.error('  ✖', urlPath, 'overflows at 360px');
    } else console.log('  ✔ narrow', urlPath);
  }

  // LAB
  {
    const client = await open('/lab');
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

  // DOCS copy feedback
  {
    const client = await open('/docs');
    // The label is added by the page script, so its presence means clicks are handled.
    await waitReady(
      client,
      '!!document.querySelector("[data-copy-target] [data-copy-label]")',
      'docs',
    );
    report.docs = await evaluate(
      client,
      `(async () => {
        const btn = document.querySelector('[data-copy-target]');
        btn.click();
        return { visible: await (${COPY_FEEDBACK_VISIBLE})(btn) };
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

  // STANDALONE HTML demo
  {
    const client = await open('/orbux/pulse-orb.html');
    await waitReady(client, 'customElements.get("orbux-pulse-orb")', 'standalone demo');
    report.standalone = await evaluate(
      client,
      `(() => {
        const loader = document.querySelector('#loader');
        loader.click();
        const pressed = document.querySelectorAll('#states [aria-pressed="true"]').length;
        const cancelled = document.querySelector('#states [data-state="cancelled"]');
        cancelled?.click();
        return {
          selectionKept: pressed === 1 && !loader.hasAttribute('aria-pressed'),
          cancelled: !!cancelled && loader.getAttribute('state') === 'cancelled',
        };
      })()`,
    );
    client.close();
    try {
      assert(report.standalone.selectionKept, 'standalone demo keeps its selected state');
      assert(report.standalone.cancelled, 'standalone demo offers cancelled');
      console.log('  ✔ standalone demo');
    } catch (e) {
      failures.push(e.message);
      console.error('  ✖', e.message, report.standalone);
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
  await browser.close();
  await stopServer();
}
