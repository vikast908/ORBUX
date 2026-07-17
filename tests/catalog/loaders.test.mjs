import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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

await import('../../packages/loaders/dist/index.js');
const registry = JSON.parse(
  await readFile(new URL('../../registry/registry.json', import.meta.url)),
);

test('every registry loader upgrades and honors the public state contract', () => {
  assert.equal(registry.loaders.length, 25);

  for (const loader of registry.loaders) {
    assert.ok(customElements.get(loader.tag), `${loader.tag} is registered`);
    const element = document.createElement(loader.tag);
    document.body.append(element);
    element.setAttribute('state', 'tool-calling');

    assert.equal(element.getAttribute('data-state'), 'tool-calling', loader.tag);
    assert.equal(element.getAttribute('aria-busy'), 'true', loader.tag);
    assert.ok(element.shadowRoot?.childElementCount, `${loader.tag} renders a shadow tree`);

    element.setAttribute('state', 'waiting');
    assert.equal(element.getAttribute('aria-busy'), 'false', loader.tag);
    element.remove();
  }
});

test('every progress-capable loader exposes determinate ARIA values', () => {
  for (const loader of registry.loaders.filter((entry) => entry.supportsProgress)) {
    const element = document.createElement(loader.tag);
    document.body.append(element);
    element.setAttribute('progress', '0.64');

    assert.equal(element.getAttribute('role'), 'progressbar', loader.tag);
    assert.equal(element.getAttribute('aria-valuenow'), '64', loader.tag);
    element.remove();
  }
});
