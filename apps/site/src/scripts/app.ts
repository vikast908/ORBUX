// Registers every OrbUX custom element, then wires the gallery's interactions.
import '@vikast908/loaders';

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

for (const button of document.querySelectorAll<HTMLElement>('[data-copy-target]')) {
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

// --- state switching + copy (event delegation) ---
document.addEventListener('click', (event) => {
  const target = event.target as HTMLElement;

  const stateBtn = target.closest<HTMLElement>('[data-set-state]');
  if (stateBtn) {
    const scope = stateBtn.closest<HTMLElement>('[data-loader-scope]') ?? document;
    loaderIn(scope)?.setAttribute('state', stateBtn.dataset.setState ?? 'thinking');
    for (const btn of scope.querySelectorAll<HTMLElement>('[data-set-state]')) {
      btn.classList.toggle('is-active', btn === stateBtn);
    }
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
        () => showCopyResult(copyHtmlBtn, 'Copied!', true),
        () => showCopyResult(copyHtmlBtn, 'Copy failed', false),
      );
    return;
  }

  const copyBtn = target.closest<HTMLElement>('[data-copy-target]');
  if (copyBtn) {
    const source = document.querySelector(copyBtn.dataset.copyTarget ?? '')?.textContent ?? '';
    void copyText(source).then(
      () => showCopyResult(copyBtn, 'Copied!', true),
      () => showCopyResult(copyBtn, 'Copy failed', false),
    );
  }
});

// Prepare dual-label feedback on HTML copy buttons (same as copy-target buttons).
for (const button of document.querySelectorAll<HTMLElement>('[data-copy-html]')) {
  prepareCopyButton(button);
}

// Force a real file download for HTML demos (some browsers navigate instead of
// saving when the `download` attribute is ignored).
document.addEventListener('click', (event) => {
  const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('[data-download-html]');
  if (!link) return;
  const href = link.getAttribute('href');
  const filename = link.getAttribute('download') || `${link.dataset.downloadHtml ?? 'loader'}.html`;
  if (!href) return;
  event.preventDefault();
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
    })
    .catch(() => {
      window.open(href, '_blank', 'noopener,noreferrer');
    });
});

// --- tier filter ---
const filterBar = document.querySelector<HTMLElement>('[data-filter-bar]');
filterBar?.addEventListener('click', (event) => {
  const btn = (event.target as HTMLElement).closest<HTMLElement>('[data-filter-tier]');
  if (!btn || btn.classList.contains('is-active')) return;
  const tier = btn.dataset.filterTier ?? 'all';
  const applyFilter = (): void => {
    for (const b of filterBar.querySelectorAll<HTMLElement>('[data-filter-tier]')) {
      b.classList.toggle('is-active', b === btn);
    }
    for (const card of document.querySelectorAll<HTMLElement>('[data-card]')) {
      card.style.display = tier === 'all' || card.dataset.tier === tier ? '' : 'none';
    }
  };
  const transitionDocument = document as Document & {
    startViewTransition?: Document['startViewTransition'];
  };
  if (transitionDocument.startViewTransition) {
    const transition = transitionDocument.startViewTransition(applyFilter);
    void transition.ready.catch((error: unknown) => {
      // Starting a new filter transition intentionally skips the previous one.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        console.error('[orbux filter transition]', error);
      }
    });
  } else {
    applyFilter();
  }
});

// --- detail-page controls ---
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
        loader.setAttribute('progress', input.value);
        if (value) value.textContent = `${Math.round(Number(input.value) * 100)}%`;
        break;
    }
  };
  input.addEventListener('input', apply);
  // Progress defaults to indeterminate on first paint; only apply when the user
  // moves the slider (or when the control is not a progress input).
  if (kind !== 'progress') apply();
  else if (value) value.textContent = 'off';
}

// --- hero auto-cycle ---
for (const el of document.querySelectorAll<HTMLElement>('[data-autocycle]')) {
  const cycle = ['thinking', 'tool-calling', 'streaming', 'done', 'thinking', 'error'];
  const pill = el.parentElement?.querySelector<HTMLElement>('[data-state-pill]') ?? null;
  let i = 0;
  const step = (): void => {
    const state = cycle[i % cycle.length] ?? 'thinking';
    el.setAttribute('state', state);
    if (pill) pill.textContent = `state = "${state}"`;
    i += 1;
  };
  step();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.setInterval(step, 2600);
  }
}
