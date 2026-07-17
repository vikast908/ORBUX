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
const recipeCatalog = JSON.parse(
  await readFile(new URL('../../packages/loaders/src/recipe-catalog.json', import.meta.url)),
);
const { defineGeneratedLoader, getGeneratedRecipe } = await import(
  '../../packages/loaders/dist/generated-loader.js'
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
  assert.equal(registry.loaders.length, 237);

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

test('signature loaders are handcrafted and structurally independent', () => {
  const expectedIds = new Set([
    'arcane-seal',
    'crimson-sigil',
    'cyber-glitch',
    'ember-flame',
    'frost-bloom',
    'shadow-rise',
    'solar-flare',
    'spectral-smoke',
    'storm-sigil',
    'tidal-orb',
    'void-singularity',
    'vortex-sphere',
  ]);
  const signatures = registry.loaders.filter((loader) => loader.tags.includes('signature'));
  const motionNames = new Set();
  const structureParts = new Set();
  const previewPalettes = new Set();

  assert.deepEqual(new Set(signatures.map((loader) => loader.id)), expectedIds);
  for (const loader of signatures) {
    assert.ok(!loader.tags.includes('generated-recipe'), `${loader.id} is handcrafted`);
    assert.match(loader.preview?.primary ?? '', /^#[0-9a-f]{6}$/i, `${loader.id} has a primary`);
    assert.match(
      loader.preview?.secondary ?? '',
      /^#[0-9a-f]{6}$/i,
      `${loader.id} has a secondary`,
    );
    const element = document.createElement(loader.tag);
    document.body.append(element);
    const style = [...(element.shadowRoot?.querySelectorAll('style') ?? [])]
      .map((node) => node.textContent ?? '')
      .join('\n');
    const motionName = style.match(/@keyframes\s+(orbux-[a-z0-9-]+)/)?.[1];
    const structurePart = element.shadowRoot?.querySelector('[part]')?.getAttribute('part');

    assert.ok(motionName, `${loader.id} owns a named motion system`);
    assert.ok(structurePart, `${loader.id} exposes a visual part`);
    assert.match(style, /data-state="streaming"/, `${loader.id} reacts to streaming`);
    assert.match(style, /data-state="tool-calling"/, `${loader.id} reacts to tools`);
    assert.match(style, /data-state="done"/, `${loader.id} reacts to completion`);
    assert.match(style, /data-state="error"/, `${loader.id} reacts to errors`);
    assert.match(style, /data-reduced-motion="true"/, `${loader.id} reduces motion`);
    assert.match(style, /data-paused="true"/, `${loader.id} can pause`);
    motionNames.add(motionName);
    structureParts.add(structurePart);
    previewPalettes.add(`${loader.preview.primary}:${loader.preview.secondary}`);
    element.remove();
  }

  assert.equal(motionNames.size, expectedIds.size);
  assert.equal(structureParts.size, expectedIds.size);
  assert.equal(previewPalettes.size, expectedIds.size);
});

test('the recipe catalog contains 200 structure-and-motion combinations', () => {
  const recipes = registry.loaders.filter((loader) => loader.tags.includes('recipe'));
  const motions = new Set(recipeCatalog.motions);
  const forms = new Map(recipeCatalog.forms.map((form) => [form.id, form]));
  const combinations = new Set();

  for (const loader of recipes) {
    const recipe = getGeneratedRecipe(loader.id);
    const form = forms.get(recipe.form);
    assert.ok(motions.has(recipe.motion), `${loader.id} resolves a canonical motion`);
    assert.ok(form, `${loader.id} resolves a canonical form`);
    assert.ok(loader.tags.includes('generated-recipe'), `${loader.id} is marked as generated`);
    assert.ok(loader.tags.includes(recipe.motion), `${loader.id} publishes its motion tag`);
    assert.ok(loader.tags.includes(recipe.form), `${loader.id} publishes its form tag`);
    combinations.add(`${recipe.motion}:${recipe.form}`);

    const element = document.createElement(loader.tag);
    document.body.append(element);
    assert.equal(element.dataset.motion, recipe.motion, loader.id);
    assert.equal(element.dataset.form, recipe.form, loader.id);
    assert.equal(element.dataset.layout, form.layout, loader.id);
    assert.equal(
      element.shadowRoot?.querySelectorAll('[part="piece"]').length,
      form.count,
      loader.id,
    );
    assert.equal(
      'recipeId' in element.constructor,
      false,
      `${loader.id} does not expose mutable identity`,
    );
    assert.equal(
      Object.hasOwn(element, 'recipe'),
      false,
      `${loader.id} keeps identity in its closure`,
    );
    element.remove();
  }

  assert.equal(recipes.length, 200);
  assert.equal(motions.size, 10);
  assert.equal(forms.size, 20);
  assert.equal(combinations.size, 200);
  assert.throws(
    () => defineGeneratedLoader('drift-missing-form'),
    /Unknown generated loader recipe/,
  );
});

test('registry reports measured browser bundle sizes', () => {
  for (const loader of registry.loaders) {
    assert.ok(loader.bundleBytes > 0, `${loader.id} has a minified bundle size`);
    assert.ok(loader.gzipBytes > 0, `${loader.id} has a gzip bundle size`);
    assert.ok(loader.gzipBytes <= loader.bundleBytes, `${loader.id} gzip size is plausible`);
    if (loader.tags.includes('generated-recipe')) {
      assert.ok(loader.bundleBytes > loader.sizeBytes, `${loader.id} includes its shared runtime`);
    }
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
