// Registers every OrbUX custom element, then wires the gallery's interactions.
import '@orbux/loaders';

function loaderIn(scope: ParentNode): HTMLElement | null {
  return scope.querySelector<HTMLElement>('[data-orbux]');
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

  const copyBtn = target.closest<HTMLElement>('[data-copy-target]');
  if (copyBtn) {
    const source = document.querySelector(copyBtn.dataset.copyTarget ?? '')?.textContent ?? '';
    void navigator.clipboard?.writeText(source).then(() => {
      const original = copyBtn.textContent;
      copyBtn.textContent = 'Copied!';
      copyBtn.classList.add('is-copied');
      window.setTimeout(() => {
        copyBtn.textContent = original;
        copyBtn.classList.remove('is-copied');
      }, 1400);
    });
  }
});

// --- tier filter ---
const filterBar = document.querySelector<HTMLElement>('[data-filter-bar]');
filterBar?.addEventListener('click', (event) => {
  const btn = (event.target as HTMLElement).closest<HTMLElement>('[data-filter-tier]');
  if (!btn) return;
  const tier = btn.dataset.filterTier ?? 'all';
  for (const b of filterBar.querySelectorAll<HTMLElement>('[data-filter-tier]')) {
    b.classList.toggle('is-active', b === btn);
  }
  for (const card of document.querySelectorAll<HTMLElement>('[data-card]')) {
    card.style.display = tier === 'all' || card.dataset.tier === tier ? '' : 'none';
  }
});

// --- detail-page controls ---
for (const input of document.querySelectorAll<HTMLInputElement>('[data-control]')) {
  const scope = input.closest<HTMLElement>('[data-loader-scope]') ?? document;
  const loader = loaderIn(scope);
  const kind = input.dataset.control;
  const apply = (): void => {
    if (!loader) return;
    switch (kind) {
      case 'size':
        loader.style.setProperty('--orbux-size', `${input.value}px`);
        break;
      case 'speed':
        loader.setAttribute('speed', input.value);
        break;
      case 'color':
        loader.style.setProperty('--orbux-color', input.value);
        break;
      case 'color2':
        loader.style.setProperty('--orbux-color-2', input.value);
        break;
      case 'progress':
        loader.setAttribute('progress', input.value);
        break;
    }
  };
  input.addEventListener('input', apply);
  apply();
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
  window.setInterval(step, 2600);
}
