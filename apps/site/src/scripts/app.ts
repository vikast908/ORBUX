// Registers the loaders on the home page, then wires the site's interactions.
import '@vikast908/loaders/aurora-orb';
import '@vikast908/loaders/dot-globe';
import '@vikast908/loaders/energy-core';
import '@vikast908/loaders/event-horizon';
import '@vikast908/loaders/gradient-blob';
import '@vikast908/loaders/ink-drop';
import '@vikast908/loaders/liquid-metal';
import '@vikast908/loaders/plasma-field';
import '@vikast908/loaders/prism-gem';
import '@vikast908/loaders/pulse-orb';
import '@vikast908/loaders/soap-bubble';
import '@vikast908/loaders/voice-ribbon';

type Theme = 'light' | 'dark';

const themeQuery = window.matchMedia('(prefers-color-scheme: dark)');
const themeButton = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');

function currentTheme(): Theme {
  const selected = document.documentElement.dataset.theme;
  if (selected === 'light' || selected === 'dark') return selected;
  return themeQuery.matches ? 'dark' : 'light';
}

function syncThemeControl(): void {
  const current = currentTheme();
  const next = current === 'dark' ? 'light' : 'dark';
  if (!themeButton) return;
  themeButton.dataset.themeCurrent = current;
  themeButton.setAttribute('aria-label', `Use ${next} appearance`);
  themeButton.setAttribute('title', `Use ${next} appearance`);
  themeButton.setAttribute('aria-pressed', current === 'dark' ? 'true' : 'false');
  const label = themeButton.querySelector<HTMLElement>('[data-theme-label]');
  if (label) label.textContent = `Use ${next} appearance`;
}

syncThemeControl();
themeQuery.addEventListener('change', syncThemeControl);
themeQuery.addEventListener('change', () => window.dispatchEvent(new Event('orbux:themechange')));
themeButton?.addEventListener('click', () => {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.classList.add('is-theme-changing');
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('orbux-theme', next);
  } catch {
    // Keep the selected appearance for this page even if persistence is unavailable.
  }
  syncThemeControl();
  window.dispatchEvent(new Event('orbux:themechange'));
  window.setTimeout(() => document.documentElement.classList.remove('is-theme-changing'), 260);
});

function loaderIn(scope: ParentNode): HTMLElement | null {
  return scope.querySelector<HTMLElement>('[data-orbux]');
}

const copyTimers = new WeakMap<HTMLElement, number>();

function prepareCopyButton(button: HTMLElement): void {
  if (button.querySelector('[data-copy-label]')) return;
  const label = document.createElement('span');
  label.dataset.copyLabel = '';
  label.textContent = button.textContent?.trim() || 'Copy';
  const status = document.createElement('span');
  status.dataset.copyStatus = '';
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-hidden', 'true');
  button.replaceChildren(label, status);
}

for (const button of document.querySelectorAll<HTMLElement>(
  '[data-copy-target], [data-copy-html]',
)) {
  prepareCopyButton(button);
}

async function copyText(source: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(source);
    return;
  }
  throw new Error('Clipboard API is unavailable');
}

function showCopyResult(button: HTMLElement, message: string, success: boolean): void {
  const existing = copyTimers.get(button);
  if (existing != null) window.clearTimeout(existing);
  prepareCopyButton(button);
  const label = button.querySelector<HTMLElement>('[data-copy-label]');
  const status = button.querySelector<HTMLElement>('[data-copy-status]');
  if (!label || !status) return;
  label.setAttribute('aria-hidden', 'true');
  status.setAttribute('aria-hidden', 'false');
  status.textContent = message;
  button.classList.add('has-copy-result');
  button.classList.toggle('is-copied', success);
  button.classList.toggle('is-copy-error', !success);
  const timer = window.setTimeout(() => {
    button.classList.remove('has-copy-result', 'is-copied', 'is-copy-error');
    label.setAttribute('aria-hidden', 'false');
    status.setAttribute('aria-hidden', 'true');
    copyTimers.delete(button);
  }, 1400);
  copyTimers.set(button, timer);
}

function syncStateButtons(scope: ParentNode, active: HTMLElement): void {
  for (const btn of scope.querySelectorAll<HTMLElement>('[data-set-state]')) {
    const on = btn === active;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

// Initialize aria-pressed on state chips that render with .is-active from HTML.
for (const btn of document.querySelectorAll<HTMLElement>('[data-set-state]')) {
  btn.setAttribute('aria-pressed', btn.classList.contains('is-active') ? 'true' : 'false');
}

// --- state switching + copy (event delegation) ---
document.addEventListener('click', (event) => {
  const target = event.target as HTMLElement;

  const stateBtn = target.closest<HTMLElement>('[data-set-state]');
  if (stateBtn) {
    showState(stateBtn);
    return;
  }

  const copyHtmlBtn = target.closest<HTMLElement>('[data-copy-html]');
  if (copyHtmlBtn) {
    const url = copyHtmlBtn.dataset.copyHtml ?? '';
    void fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.text();
      })
      .then((html) => copyText(html))
      .then(
        () => showCopyResult(copyHtmlBtn, '✓ Copied', true),
        () => showCopyResult(copyHtmlBtn, 'Copy failed', false),
      );
    return;
  }

  const copyBtn = target.closest<HTMLElement>('[data-copy-target]');
  if (copyBtn) {
    const source = document.querySelector(copyBtn.dataset.copyTarget ?? '')?.textContent ?? '';
    void copyText(source).then(
      () => showCopyResult(copyBtn, '✓ Copied', true),
      () => showCopyResult(copyBtn, 'Copy failed', false),
    );
  }
});

// The label to restore, kept so a click during the feedback window does not
// capture "✓ Saved" as the link's own text.
const downloadLabels = new WeakMap<HTMLAnchorElement, string>();
const downloadTimers = new WeakMap<HTMLAnchorElement, number>();

// Force a real file download for HTML demos (some browsers navigate instead of
// saving when the `download` attribute is ignored). Brief status on the link.
document.addEventListener('click', (event) => {
  const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('[data-download-html]');
  if (!link) return;
  const href = link.getAttribute('href');
  const filename = link.getAttribute('download') || `${link.dataset.downloadHtml ?? 'loader'}.html`;
  if (!href) return;
  event.preventDefault();
  const original = downloadLabels.get(link) ?? (link.textContent?.trim() || 'Download HTML');
  downloadLabels.set(link, original);
  window.clearTimeout(downloadTimers.get(link));
  link.classList.remove('is-download-done', 'is-download-error');
  link.classList.add('is-downloading');
  link.setAttribute('aria-busy', 'true');
  void fetch(href)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.blob();
    })
    .then((blob) => {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      link.textContent = '✓ Saved';
      link.classList.add('is-download-done');
    })
    .catch(() => {
      link.textContent = 'Open instead';
      link.classList.add('is-download-error');
      window.open(href, '_blank', 'noopener,noreferrer');
    })
    .finally(() => {
      link.classList.remove('is-downloading');
      link.removeAttribute('aria-busy');
      window.clearTimeout(downloadTimers.get(link));
      const timer = window.setTimeout(() => {
        link.textContent = original;
        link.classList.remove('is-download-done', 'is-download-error');
      }, 1600);
      downloadTimers.set(link, timer);
    });
});

// --- detail-page controls (size, speed, color, progress) ---
for (const input of document.querySelectorAll<HTMLInputElement>('[data-control]')) {
  const scope = input.closest<HTMLElement>('[data-loader-scope]') ?? document;
  const loader = loaderIn(scope);
  const kind = input.dataset.control;
  const value = input
    .closest<HTMLElement>('.control-group')
    ?.querySelector<HTMLOutputElement>('[data-control-value]');
  const apply = (): void => {
    if (!loader) return;
    switch (kind) {
      case 'size':
        loader.style.setProperty('--orbux-size', `${input.value}px`);
        if (value) value.textContent = `${input.value}px`;
        break;
      case 'speed':
        loader.setAttribute('speed', input.value);
        if (value) value.textContent = `${Number(input.value).toFixed(2).replace(/\.00$/, '')}×`;
        break;
      case 'color':
        loader.style.setProperty('--orbux-color', input.value);
        break;
      case 'color2':
        loader.style.setProperty('--orbux-color-2', input.value);
        break;
      case 'progress':
        // First interaction turns on determinate progress.
        loader.setAttribute('progress', input.value);
        if (value) value.textContent = `${Math.round(Number(input.value) * 100)}%`;
        input.setAttribute('aria-valuetext', `${Math.round(Number(input.value) * 100)} percent`);
        break;
    }
  };

  // `input` for live drag; `change` for color pickers / keyboard commit on some browsers.
  input.addEventListener('input', apply);
  input.addEventListener('change', apply);

  // Double-click progress to return to indeterminate ("off").
  if (kind === 'progress') {
    input.title = 'Drag to set progress. Double-click to turn off.';
    input.addEventListener('dblclick', () => {
      loader?.removeAttribute('progress');
      input.value = '0';
      if (value) value.textContent = 'off';
      input.setAttribute('aria-valuetext', 'off');
    });
  }

  // Progress starts indeterminate, and colors start as the page rendered them, so
  // both wait for the visitor. Size and speed match their sliders right away.
  if (kind === 'size' || kind === 'speed') apply();
  else if (kind === 'progress' && value) value.textContent = 'off';
}

// --- home stage: swap which orb is in front of the word ---
const stageOrb = document.querySelector<HTMLElement>('[data-stage-orb]');
for (const pick of document.querySelectorAll<HTMLElement>('[data-stage-pick]')) {
  pick.addEventListener('click', () => {
    const current = stageOrb && loaderIn(stageOrb);
    if (!current) return;
    const orb = document.createElement(pick.dataset.stagePick ?? 'orbux-pulse-orb');
    for (const { name, value } of current.attributes) {
      if (/^(data-orbux|data-autocycle|state|aria-live)$/.test(name)) orb.setAttribute(name, value);
    }
    current.replaceWith(orb);
    for (const other of document.querySelectorAll('[data-stage-pick]')) {
      other.classList.toggle('is-active', other === pick);
      other.setAttribute('aria-pressed', String(other === pick));
    }
  });
}

// --- state dock: one state drives every loader on the page, and the page itself ---
const dock = document.querySelector<HTMLElement>('[data-dock]');

// Canvas loaders cache their colors, so tell them when the page tint has settled.
document.documentElement.addEventListener('transitionend', (event) => {
  if (event.propertyName === '--lit') window.dispatchEvent(new Event('orbux:themechange'));
});

function showState(button: HTMLElement): void {
  const scope = button.closest<HTMLElement>('[data-loader-scope]') ?? document;
  const state = button.dataset.setState ?? 'thinking';
  for (const loader of scope.querySelectorAll('[data-orbux]')) loader.setAttribute('state', state);
  syncStateButtons(scope, button);
  document.documentElement.dataset.agentState = state;
  const log = scope.querySelector<HTMLElement>('[data-state-pill]');
  if (log) log.textContent = button.dataset.log ?? state;
  const word = scope.querySelector<HTMLElement>('[data-state-word]');
  if (word) {
    word.textContent = state;
    word.style.setProperty('--chars', String(Math.max(state.length, 6)));
  }
  const code = scope.querySelector<HTMLElement>('[data-state-code]');
  if (code) code.textContent = state;
  const track = button.parentElement;
  if (track && track.scrollWidth > track.clientWidth) {
    track.scrollTo({ left: button.offsetLeft - (track.clientWidth - button.offsetWidth) / 2 });
  }
}

if (dock) {
  const RUN = ['thinking', 'tool-calling', 'waiting', 'streaming', 'done'];
  const STEP_MS = 2600;
  const steps = [...dock.querySelectorAll<HTMLElement>('[data-set-state]')];
  const toggle = dock.querySelector<HTMLButtonElement>('[data-run-toggle]');
  const stage = document.querySelector<HTMLElement>('[data-stage]');
  document.documentElement.dataset.agentState = 'thinking';

  let playing =
    dock.hasAttribute('data-autoplay') &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let onStage = true;
  let timer = 0;

  const schedule = (): void => {
    window.clearTimeout(timer);
    dock.dataset.playing = String(playing);
    toggle?.setAttribute('aria-label', playing ? 'Pause the example run' : 'Play the example run');
    if (!playing || !onStage) return;
    timer = window.setTimeout(() => {
      const now = steps.find((step) => step.classList.contains('is-active'))?.dataset.setState;
      const next = RUN[(RUN.indexOf(now ?? '') + 1) % RUN.length];
      const step = steps.find((button) => button.dataset.setState === next);
      if (step) showState(step);
      schedule();
    }, STEP_MS);
  };

  // Choosing a state holds it until the visitor presses play.
  dock.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-run-toggle]')) playing = !playing;
    else if (target.closest('[data-set-state]')) playing = false;
    else return;
    schedule();
  });
  // Past the stage the run holds still, so the page does not change color while
  // someone is reading it.
  if (stage) {
    new IntersectionObserver(
      ([entry]) => {
        onStage = entry?.isIntersecting ?? true;
        schedule();
      },
      { threshold: 0.35 },
    ).observe(stage);
  }
  schedule();
}
