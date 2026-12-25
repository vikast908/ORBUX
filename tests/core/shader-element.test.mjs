import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://orbux.test/' });
const resizeCallbacks = new Set();
Object.assign(globalThis, {
  window,
  document: window.document,
  HTMLElement: window.HTMLElement,
  CustomEvent: window.CustomEvent,
  customElements: window.customElements,
  getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window),
  cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  ResizeObserver: class {
    constructor(callback) {
      this.callback = callback;
    }
    observe() {
      resizeCallbacks.add(this.callback);
    }
    disconnect() {
      resizeCallbacks.delete(this.callback);
    }
  },
});

const COMPLETION_STATUS_KHR = 0x91b1;
/** What the pretend driver reports about every program. */
const compiler = { finished: true, links: true };

/** Records program lifetime and draws; every other WebGL call is a no-op. */
function createFakeGl() {
  const stats = { livePrograms: 0, draws: 0, blockingChecks: 0 };
  const methods = {
    createShader: () => ({}),
    LINK_STATUS: 0x8b82,
    getShaderParameter: () => {
      stats.blockingChecks++;
      return compiler.links;
    },
    createProgram: () => {
      stats.livePrograms++;
      return {};
    },
    deleteProgram: () => {
      stats.livePrograms--;
    },
    getProgramParameter: (_program, name) => {
      if (name === COMPLETION_STATUS_KHR) return compiler.finished;
      stats.blockingChecks++;
      return compiler.links;
    },
    getUniformLocation: () => null,
    getAttribLocation: () => 0,
    createBuffer: () => ({}),
    getExtension: () => ({ COMPLETION_STATUS_KHR }),
    drawArrays: () => {
      stats.draws++;
    },
  };
  const gl = new Proxy(methods, { get: (target, key) => target[key] ?? (() => {}) });
  return { gl, stats };
}

const COLORS = {
  '#000': [0, 0, 0, 1],
  '#fff': [255, 255, 255, 1],
  black: [0, 0, 0, 1],
  blue: [0, 0, 255, 1],
  'rgba(255, 0, 0, 0.5)': [255, 0, 0, 0.5],
};
const serialize = ([r, g, b, a]) =>
  a === 1
    ? `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`
    : `rgba(${r}, ${g}, ${b}, ${a})`;

/** A one-pixel 2D context with real fillStyle rejection and source-over blending. */
function createFake2d() {
  let fill = COLORS['#000'];
  let pixel = [0, 0, 0, 0];
  return {
    copies: 0,
    drawImage() {
      this.copies++;
    },
    get fillStyle() {
      return serialize(fill);
    },
    set fillStyle(value) {
      fill = COLORS[value] ?? fill;
    },
    clearRect() {
      pixel = [0, 0, 0, 0];
    },
    fillRect() {
      const [r, g, b, a] = fill;
      const alpha = a + pixel[3] * (1 - a);
      const blend = (top, bottom) => (top * a + bottom * pixel[3] * (1 - a)) / alpha;
      pixel = [blend(r, pixel[0]), blend(g, pixel[1]), blend(b, pixel[2]), alpha];
    },
    getImageData: () => ({ data: [...pixel.slice(0, 3).map(Math.round), pixel[3] * 255] }),
  };
}

const contexts = new WeakMap();
/** Every WebGL context the page has asked for, oldest first. */
const glContexts = [];
window.HTMLCanvasElement.prototype.getContext = function getContext(type) {
  if (!contexts.has(this)) {
    if (type === '2d') contexts.set(this, createFake2d());
    else {
      const { gl, stats } = createFakeGl();
      contexts.set(this, gl);
      glContexts.push({ canvas: this, stats });
    }
  }
  return contexts.get(this);
};

const { parseColor, ShaderElement } = await import('../../packages/core/dist/index.js');

class TestShader extends ShaderElement {
  fragmentSource() {
    return this.getAttribute('source') ?? '';
  }
  paint() {}
}
customElements.define('orbux-test-shader', TestShader);

/** Loaders with the same `source` share a program, so tests that watch a compile pass their own. */
function mount(source = '', tag = 'orbux-test-shader') {
  const element = document.createElement(tag);
  element.setAttribute('source', source);
  document.body.append(element);
  return element;
}
const copies = (element) => element.shadowRoot.querySelector('canvas').getContext('2d').copies;
const settle = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('any number of WebGL loaders share one context, and the same shader one program', () => {
  const elements = Array.from({ length: 40 }, (_, i) => mount(`shared ${i % 4}`));
  assert.equal(glContexts.length, 1, 'browsers drop the oldest context past about 16');
  assert.equal(glContexts[0].stats.livePrograms, 4);
  for (const element of elements) {
    assert.ok(copies(element) > 0, 'each loader gets its own picture');
    element.remove();
  }
});

test('a loader that overrides setup keeps its GL state to itself', () => {
  class OwnState extends TestShader {
    setup() {}
  }
  customElements.define('orbux-own-state', OwnState);
  const before = glContexts.length;
  const [first, second] = [mount('', 'orbux-own-state'), mount('', 'orbux-own-state')];
  assert.equal(glContexts.length, before + 2);
  assert.notEqual(first.gl, second.gl);
  assert.ok(copies(first) > 0);
  first.remove();
  second.remove();
});

test('a WebGL loader keeps rendering after it is moved in the DOM', () => {
  const element = mount();
  element.remove();
  assert.equal(element.program, null);

  document.body.append(element);
  const before = copies(element);
  element.refreshTheme();
  assert.ok(copies(element) > before);
  element.remove();
});

test('WebGL loaders come back after the browser drops the context', () => {
  const element = mount('lost');
  const { canvas } = glContexts[0];
  canvas.dispatchEvent(new window.Event('webglcontextlost'));
  assert.equal(element.program, null, 'nothing draws with a dead program');

  const before = copies(element);
  canvas.dispatchEvent(new window.Event('webglcontextrestored'));
  assert.ok(element.program);
  assert.ok(copies(element) > before);
  element.remove();
});

test('a settled WebGL loader repaints when a resize clears its canvas', async () => {
  const element = mount();
  element.state = 'done';
  await settle(300);
  assert.equal(element.getAttribute('data-settled'), 'true');

  Object.defineProperty(element.shadowRoot.querySelector('canvas'), 'clientWidth', { value: 64 });
  const before = copies(element);
  for (const callback of resizeCallbacks) callback();
  assert.ok(copies(element) > before);
  element.remove();
});

test('a WebGL loader compiles in the background and draws once it is ready', async () => {
  const { stats } = glContexts[0];
  compiler.finished = false;
  const checks = stats.blockingChecks;
  const element = mount('slow');
  element.state = 'done';
  await settle(300);
  assert.equal(stats.blockingChecks, checks, 'asking for the result early would freeze the page');
  assert.equal(copies(element), 0);

  compiler.finished = true;
  await settle(60);
  assert.ok(copies(element) > 0, 'a loader that settled meanwhile still paints');
  element.remove();
});

test('a WebGL loader far offscreen does not compile until it comes near', () => {
  const observers = [];
  globalThis.IntersectionObserver = class {
    constructor(callback) {
      this.callback = callback;
      observers.push(this);
    }
    observe() {}
    disconnect() {
      this.callback = () => {};
    }
  };
  const { stats } = glContexts[0];
  const programs = stats.livePrograms;
  const element = mount('far away');
  const report = (isIntersecting) => {
    for (const observer of observers) observer.callback([{ isIntersecting }]);
  };
  report(false);
  assert.equal(stats.livePrograms, programs);

  report(true);
  assert.ok(element.program);
  assert.ok(copies(element) > 0);
  element.remove();
  delete globalThis.IntersectionObserver;
});

test('a WebGL loader removed while compiling stays quiet', async () => {
  compiler.finished = false;
  const element = mount('removed early');
  element.remove();
  compiler.finished = true;
  await settle(60);
  assert.equal(element.program, null);
  assert.equal(copies(element), 0);
});

test('a WebGL loader whose shader fails after compiling shows the fallback', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { stats } = glContexts[0];
  const programs = stats.livePrograms;
  compiler.finished = false;
  const element = mount('broken');
  element.setAttribute('show-label', '');
  const styles = element.shadowRoot.querySelectorAll('style').length;
  compiler.finished = true;
  compiler.links = false;
  await settle(60);
  compiler.links = true;
  assert.ok(element.shadowRoot.querySelector('.orbux-frame [part="fallback"]'));
  assert.ok(element.shadowRoot.querySelector('[part="label"]'), 'the caption stays');
  assert.equal(element.shadowRoot.querySelectorAll('style').length, styles + 1);
  assert.equal(element.shadowRoot.querySelector('canvas'), null);
  assert.equal(stats.livePrograms, programs);

  const next = mount('broken');
  assert.ok(next.shadowRoot.querySelector('[part="fallback"]'), 'and so does the next one');
  element.remove();
  next.remove();
});

test('maxPixels caps the rendered size and keeps the aspect ratio', () => {
  class CappedShader extends TestShader {
    maxPixels() {
      return 10_000;
    }
  }
  customElements.define('orbux-capped-shader', CappedShader);

  const sizeOf = (tag) => {
    const element = document.createElement(tag);
    document.body.append(element);
    const canvas = element.shadowRoot.querySelector('canvas');
    Object.defineProperty(canvas, 'clientWidth', { value: 400 });
    Object.defineProperty(canvas, 'clientHeight', { value: 100 });
    for (const callback of resizeCallbacks) callback();
    element.remove();
    return [canvas.width, canvas.height];
  };
  assert.deepEqual(sizeOf('orbux-capped-shader'), [200, 50]);
  assert.deepEqual(sizeOf('orbux-test-shader'), [400, 100], 'uncapped by default');
});

test('parseColor does not blend a translucent color with the previous one', () => {
  assert.deepEqual(parseColor('blue'), [0, 0, 1]);
  assert.deepEqual(parseColor('rgba(255, 0, 0, 0.5)'), [1, 0, 0]);
});

test('parseColor rejects invalid colors but still accepts black and white', () => {
  assert.equal(parseColor('not-a-color'), null);
  assert.equal(parseColor(''), null);
  assert.deepEqual(parseColor('black'), [0, 0, 0]);
  assert.deepEqual(parseColor('#fff'), [1, 1, 1]);
});
