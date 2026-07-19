#!/usr/bin/env node
/**
 * Scaffold a new OrbUX loader.
 *
 *   pnpm new:loader <id> [tier]
 *
 * Creates packages/loaders/src/<id>/ with a starter component, meta.json and
 * README, and reminds you to register it in src/index.ts.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const id = process.argv[2];
const tier = process.argv[3] ?? 'css-svg';
const VALID_TIERS = ['css-svg', 'canvas', 'webgl', 'lottie'];

if (!id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) {
  console.error('Usage: pnpm new:loader <kebab-id> [css-svg|canvas|webgl|lottie]');
  process.exit(1);
}
if (!VALID_TIERS.includes(tier)) {
  console.error(`Invalid tier "${tier}". Expected one of: ${VALID_TIERS.join(', ')}`);
  process.exit(1);
}

const pascal = id
  .split('-')
  .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
  .join('');
const className = `Orbux${pascal}`;
const tag = `orbux-${id}`;
const name = id
  .split('-')
  .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
  .join(' ');

const folder = path.join(ROOT, 'packages', 'loaders', 'src', id);

function cssComponent() {
  return `import { OrbuxElement } from '@vikast908/core';

const STYLES = /* css */ \`
.stage {
  inline-size: 100%;
  block-size: 100%;
  display: grid;
  place-items: center;
}
/* TODO: implement your loader. React to states via :host([data-state="..."]). */
:host([data-reduced-motion="true"]) * { animation: none !important; }
:host([data-paused="true"]) * { animation-play-state: paused; }
\`;

export class ${className} extends OrbuxElement {
  protected build(): void {
    const style = document.createElement('style');
    style.textContent = STYLES;
    const stage = document.createElement('div');
    stage.className = 'stage';
    stage.setAttribute('part', 'stage');
    this.root.append(style, stage);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('${tag}')) {
  customElements.define('${tag}', ${className});
}

declare global {
  interface HTMLElementTagNameMap {
    '${tag}': ${className};
  }
}
`;
}

function canvasComponent() {
  return `import { Canvas2DElement, type OrbuxFrameInfo } from '@vikast908/core';

export class ${className} extends Canvas2DElement {
  protected draw(_info: OrbuxFrameInfo): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.clear();
    ctx.fillStyle = this.cssColor('--orbux-color', '#6366f1');
    ctx.beginPath();
    ctx.arc(this.width / 2, this.height / 2, Math.min(this.width, this.height) * 0.25, 0, Math.PI * 2);
    ctx.fill();
    // TODO: animate from _info and distinguish every agent state.
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('${tag}')) {
  customElements.define('${tag}', ${className});
}

declare global {
  interface HTMLElementTagNameMap {
    '${tag}': ${className};
  }
}
`;
}

function webglComponent() {
  return `import { type OrbuxFrameInfo, ShaderElement } from '@vikast908/core';

const FRAGMENT = /* glsl */ \`
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uColor;

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float radius = 0.62 + sin(uTime * 2.0) * 0.04;
  float alpha = smoothstep(radius, radius - 0.08, length(uv));
  gl_FragColor = vec4(uColor, alpha);
}
\`;

export class ${className} extends ShaderElement {
  protected fragmentSource(): string {
    return FRAGMENT;
  }

  protected paint(gl: WebGLRenderingContext, _info: OrbuxFrameInfo): void {
    gl.uniform3fv(this.uniform('uColor'), this.cssColorRGB('--orbux-color', [0.39, 0.4, 0.95]));
    // TODO: distinguish every agent state using _info.state.
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('${tag}')) {
  customElements.define('${tag}', ${className});
}

declare global {
  interface HTMLElementTagNameMap {
    '${tag}': ${className};
  }
}
`;
}

function lottieComponent() {
  return `import { OrbuxElement } from '@vikast908/core';

export class ${className} extends OrbuxElement {
  protected build(): void {
    const stage = document.createElement('div');
    stage.setAttribute('part', 'stage');
    stage.textContent = 'TODO: mount and drive your Lottie renderer here.';
    this.root.append(stage);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('${tag}')) {
  customElements.define('${tag}', ${className});
}

declare global {
  interface HTMLElementTagNameMap {
    '${tag}': ${className};
  }
}
`;
}

const component =
  tier === 'canvas'
    ? canvasComponent()
    : tier === 'webgl'
      ? webglComponent()
      : tier === 'lottie'
        ? lottieComponent()
        : cssComponent();

const meta = {
  $schema: '../../../../registry/schema.json',
  id,
  name,
  tag,
  tier,
  description: `TODO: describe ${name}.`,
  tags: [],
  states: ['idle', 'thinking', 'streaming', 'tool-calling', 'waiting', 'done', 'error'],
  supportsProgress: false,
  placement: ['block'],
  dependencies: {},
  internalDeps: ['@vikast908/core'],
  files: [`${id}.ts`],
  cssVars: [
    '--orbux-size',
    '--orbux-speed',
    '--orbux-color',
    '--orbux-color-2',
    '--orbux-color-success',
    '--orbux-color-error',
  ],
  author: 'OrbUX',
  license: 'MIT',
  version: '0.1.0',
};

const readme = `# ${name}

TODO: describe ${name}.

- **Tier:** ${tier} · **Dependencies:** none (extends \`@vikast908/core\`)

\`\`\`html
<${tag} state="thinking"></${tag}>
\`\`\`
`;

await mkdir(folder, { recursive: true });
await writeFile(path.join(folder, `${id}.ts`), component, { flag: 'wx' }).catch(() => {
  console.error(`Refusing to overwrite existing ${id}/${id}.ts`);
  process.exit(1);
});
await writeFile(path.join(folder, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
await writeFile(path.join(folder, 'README.md'), readme);

// Register the package subpath so `@vikast908/loaders/<id>` resolves after build.
const packageFile = path.join(ROOT, 'packages', 'loaders', 'package.json');
const packageJson = JSON.parse(await readFile(packageFile, 'utf8'));
packageJson.exports[`./${id}`] = {
  types: `./dist/${id}/${id}.d.ts`,
  default: `./dist/${id}/${id}.js`,
};
packageJson.exports = Object.fromEntries(
  Object.entries(packageJson.exports).sort(([a], [b]) => a.localeCompare(b)),
);
await writeFile(packageFile, `${JSON.stringify(packageJson, null, 2)}\n`);

console.log(`\x1b[32m✔ created packages/loaders/src/${id}/\x1b[0m`);
console.log('  Next steps:');
console.log(`    1. Add  import './${id}/${id}.js';  to packages/loaders/src/index.ts`);
console.log(`    2. Also export { ${className} } from './${id}/${id}.js';`);
console.log('    3. Implement the loader, then run  pnpm registry');
console.log(`    4. Package export ./${id} was added to packages/loaders/package.json`);
