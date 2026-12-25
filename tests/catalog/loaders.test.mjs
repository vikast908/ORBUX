import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import Ajv from 'ajv';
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
const registrySchema = JSON.parse(
  await readFile(new URL('../../registry/registry.schema.json', import.meta.url)),
);

test('registry matches its published schema', () => {
  const validate = new Ajv({ allErrors: true }).compile(registrySchema);
  assert.equal(validate(registry), true, JSON.stringify(validate.errors, null, 2));

  const noStates = structuredClone(registry);
  noStates.loaders[0].states = [];
  assert.equal(validate(noStates), false, 'empty state lists must be rejected');

  const traversingFile = structuredClone(registry);
  traversingFile.loaders[0].files = ['../outside.ts'];
  assert.equal(validate(traversingFile), false, 'loader files must remain inside their folder');
});

test('every registry loader upgrades and honors the public state contract', () => {
  assert.equal(registry.loaders.length, 92);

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

test('registry reports measured browser bundle sizes', () => {
  for (const loader of registry.loaders) {
    assert.ok(loader.bundleBytes > 0, `${loader.id} has a minified bundle size`);
    assert.ok(loader.gzipBytes > 0, `${loader.id} has a gzip bundle size`);
    assert.ok(loader.gzipBytes <= loader.bundleBytes, `${loader.id} gzip size is plausible`);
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
