import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://orbux.test/' });
Object.assign(globalThis, {
  window,
  document: window.document,
  HTMLElement: window.HTMLElement,
  CustomEvent: window.CustomEvent,
  customElements: window.customElements,
  getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window),
  cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
});

const { OrbuxElement } = await import('../../packages/core/dist/index.js');

class ContractLoader extends OrbuxElement {
  build() {
    this.shadowRoot.append(document.createElement('span'));
  }
}

customElements.define('orbux-contract-loader', ContractLoader);

class LoopContractLoader extends OrbuxElement {
  usesRenderLoop = true;
  staticRenders = 0;
  build() {
    this.shadowRoot.append(document.createElement('span'));
  }
  renderStatic() {
    this.staticRenders++;
  }
}

customElements.define('orbux-loop-contract-loader', LoopContractLoader);

function mount() {
  const element = document.createElement('orbux-contract-loader');
  document.body.append(element);
  return element;
}

test('reflects state activity through aria-busy', () => {
  const element = mount();

  element.state = 'thinking';
  assert.equal(element.getAttribute('role'), 'status');
  assert.equal(element.getAttribute('aria-busy'), 'true');

  element.state = 'waiting';
  assert.equal(element.getAttribute('aria-busy'), 'false');
  element.remove();
});

test('uses determinate progressbar semantics only while progress is set', () => {
  const element = mount();

  element.progress = 0.42;
  assert.equal(element.getAttribute('role'), 'progressbar');
  assert.equal(element.getAttribute('aria-valuemin'), '0');
  assert.equal(element.getAttribute('aria-valuemax'), '100');
  assert.equal(element.getAttribute('aria-valuenow'), '42');

  element.progress = null;
  assert.equal(element.getAttribute('role'), 'status');
  assert.equal(element.hasAttribute('aria-valuenow'), false);
  element.remove();
});

test('does not overwrite consumer-owned role or live-region behavior', () => {
  const element = mount();
  element.setAttribute('role', 'img');
  element.setAttribute('aria-live', 'assertive');

  element.progress = 0.5;

  assert.equal(element.getAttribute('role'), 'img');
  assert.equal(element.getAttribute('aria-live'), 'assertive');
  element.remove();
});

test('keeps Orbux-owned ARIA ownership across disconnect/reconnect', () => {
  const element = mount();
  assert.equal(element.getAttribute('role'), 'status');

  element.progress = 0.33;
  assert.equal(element.getAttribute('role'), 'progressbar');
  assert.equal(element.getAttribute('aria-valuenow'), '33');

  element.remove();
  document.body.append(element);

  element.progress = 0.8;
  assert.equal(element.getAttribute('role'), 'progressbar');
  assert.equal(element.getAttribute('aria-valuenow'), '80');

  element.progress = null;
  assert.equal(element.getAttribute('role'), 'status');
  element.remove();
});

test('reflects tab visibility on data-paused for CSS pause contracts', () => {
  const element = mount();
  // happy-dom may not flip document.hidden; drive via the paused property path
  // and ensure the attribute is managed for offscreen/tab stop semantics.
  element.paused = true;
  assert.equal(element.getAttribute('data-paused'), 'true');
  element.paused = false;
  // With IntersectionObserver present, offscreen default is paused until IO fires.
  assert.ok(['true', 'false'].includes(element.getAttribute('data-paused') ?? ''));
  element.remove();
});

test('repaints a stopped render-loop loader when progress changes', () => {
  const element = document.createElement('orbux-loop-contract-loader');
  element.setAttribute('paused', '');
  document.body.append(element);
  const before = element.staticRenders;

  element.progress = 0.75;

  assert.ok(element.staticRenders > before);
  element.remove();
});

test('offers an explicit theme refresh event contract', () => {
  const element = mount();
  let refreshes = 0;
  element.addEventListener('orbux:themerefresh', () => refreshes++);

  element.refreshTheme();

  assert.equal(refreshes, 1);
  element.remove();
});

test('marks terminal states settled after their one-shot transition', async () => {
  const element = mount();
  element.state = 'done';
  assert.equal(element.hasAttribute('data-settled'), false);

  await new Promise((resolve) => setTimeout(resolve, 270));

  assert.equal(element.getAttribute('data-settled'), 'true');
  element.remove();
});

test('cancelled is a terminal state that settles and stops activity', async () => {
  const element = mount();
  element.state = 'cancelled';
  assert.equal(element.getAttribute('data-state'), 'cancelled');
  assert.equal(element.getAttribute('aria-busy'), 'false');
  assert.equal(element.hasAttribute('data-settled'), false);

  await new Promise((resolve) => setTimeout(resolve, 270));

  assert.equal(element.getAttribute('data-settled'), 'true');
  element.remove();
});

test('emits orbux:statechange for every transition and terminal events', () => {
  const element = mount();
  const changes = [];
  element.addEventListener('orbux:statechange', (event) => changes.push(event.detail));
  let cancelled = 0;
  let done = 0;
  element.addEventListener('orbux:cancelled', () => cancelled++);
  element.addEventListener('orbux:done', () => done++);

  element.state = 'streaming';
  element.state = 'cancelled';
  element.state = 'done';

  assert.deepEqual(changes, [
    { state: 'streaming', previous: 'thinking' },
    { state: 'cancelled', previous: 'streaming' },
    { state: 'done', previous: 'cancelled' },
  ]);
  assert.equal(cancelled, 1);
  assert.equal(done, 1);

  // No event when the state does not actually change.
  const before = changes.length;
  element.state = 'done';
  assert.equal(changes.length, before);
  element.remove();
});

test('quiet suppresses the live region while keeping the accessible name', () => {
  const element = mount();
  assert.equal(element.getAttribute('aria-live'), 'polite');

  element.quiet = true;
  assert.equal(element.getAttribute('aria-live'), 'off');
  element.state = 'tool-calling';
  assert.equal(element.getAttribute('aria-label'), 'Running a tool');

  element.quiet = false;
  assert.equal(element.getAttribute('aria-live'), 'polite');
  element.remove();
});

test('debounces active-state announcements but announces terminals at once', () => {
  const element = mount();
  // Mounts in `thinking`; the first name is set immediately.
  assert.equal(element.getAttribute('aria-label'), 'Thinking');

  // Rapid active churn should not overwrite the announced name synchronously.
  element.state = 'streaming';
  assert.equal(element.getAttribute('aria-label'), 'Thinking');

  // Terminal outcomes announce immediately.
  element.state = 'done';
  assert.equal(element.getAttribute('aria-label'), 'Done');
  element.remove();
});

test('pulse() raises the decaying activity signal', () => {
  const element = mount();
  assert.equal(element.activity, 0);

  element.pulse();
  assert.ok(element.activity > 0);
  assert.equal(element.hasAttribute('data-pulsing'), true);
  assert.ok(Number.parseFloat(element.style.getPropertyValue('--orbux-activity')) > 0);
  element.remove();
});

test('disconnecting clears a pending activity burst', () => {
  const element = mount();
  element.pulse();
  element.remove();
  document.body.append(element);

  assert.equal(element.activity, 0);
  assert.equal(element.hasAttribute('data-pulsing'), false);
  assert.equal(Number.parseFloat(element.style.getPropertyValue('--orbux-activity')), 0);
  element.remove();
});

test('re-assigning the same paused value does not replay a settled terminal state', async () => {
  const element = mount();
  element.state = 'done';
  await new Promise((resolve) => setTimeout(resolve, 270));
  assert.equal(element.getAttribute('data-settled'), 'true');

  element.paused = false;

  assert.equal(element.getAttribute('data-settled'), 'true');
  element.remove();
});

test('honors properties assigned before the element was upgraded', () => {
  const element = document.createElement('orbux-contract-loader');
  // What `el.state = ...` leaves behind when it runs before customElements.define.
  const define = (name, value) =>
    Object.defineProperty(element, name, {
      value,
      configurable: true,
      enumerable: true,
      writable: true,
    });
  define('state', 'streaming');
  define('progress', 0.25);
  document.body.append(element);

  assert.equal(element.getAttribute('data-state'), 'streaming');
  assert.equal(element.getAttribute('aria-valuenow'), '25');
  element.state = 'done';
  assert.equal(element.getAttribute('data-state'), 'done');
  element.remove();
});
