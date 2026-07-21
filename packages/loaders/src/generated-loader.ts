import { OrbuxElement } from '@vikast908/core';
import { recipeCatalog } from './recipe-catalog.generated.js';

type Motion = (typeof recipeCatalog.motions)[number];
type FormId = (typeof recipeCatalog.forms)[number]['id'];
type Layout = (typeof recipeCatalog.forms)[number]['layout'];

export interface GeneratedRecipeDefinition {
  readonly id: string;
  readonly motion: Motion;
  readonly form: FormId;
  readonly count: number;
  readonly layout: Layout;
}

const COMMON_STYLES = /* css */ `
:host {
  --_ease-out: cubic-bezier(.23, 1, .32, 1);
  --_ease-in-out: cubic-bezier(.77, 0, .175, 1);
  --_duration: 1.1s;
}
.stage {
  position: relative;
  display: grid;
  place-items: center;
  inline-size: 100%;
  block-size: 100%;
  transition: transform 180ms var(--_ease-out), opacity 160ms ease;
  transform: translateZ(0);
}
.piece {
  --_delay: calc(var(--_duration) * var(--_i) / var(--_n) * -1);
  --_place: translate(0);
  background: linear-gradient(145deg, var(--orbux-color-2, #a855f7), var(--orbux-color, #6366f1));
  box-shadow: 0 0 10px color-mix(in srgb, var(--orbux-color, #6366f1) 38%, transparent);
  animation-duration: calc(var(--_duration) * var(--orbux-speed-scale));
  animation-delay: var(--_delay);
  animation-iteration-count: infinite;
  animation-timing-function: var(--_ease-in-out);
}

/* All motion keyframes are installed with every recipe so layouts can retarget
   animation-name (fallbacks and per-form overrides) and every name resolves.
   Keyframes compose three layout-tunable custom properties:
   --_place  static placement transform (e.g. the orbit ring position)
   --_amp    translation amplitude multiplier
   --_scale / --_swing  scale floor and rotation multiplier */
@keyframes orbux-recipe-drift {
  0%, 100% { transform: var(--_place) translateX(calc(var(--_amp, 1) * -28%)); opacity: .42; }
  50% { transform: var(--_place) translateX(calc(var(--_amp, 1) * 28%)); opacity: 1; }
}
@keyframes orbux-recipe-fold {
  0%, 100% { transform: var(--_place) scaleX(.42) rotate(-4deg); opacity: .48; }
  50% { transform: var(--_place) scaleX(1) rotate(4deg); opacity: 1; }
}
@keyframes orbux-recipe-march {
  0%, 100% { transform: var(--_place) translateY(calc(var(--_amp, 1) * 24%)); opacity: .38; }
  50% { transform: var(--_place) translateY(calc(var(--_amp, 1) * -24%)); opacity: 1; }
}
@keyframes orbux-recipe-orbit {
  from { transform: rotate(0turn) translateY(var(--_radius, -145%)); }
  to { transform: rotate(1turn) translateY(var(--_radius, -145%)); }
}
@keyframes orbux-recipe-pulse {
  0%, 100% { transform: var(--_place) scale(var(--_scale, .62)); opacity: .38; }
  50% { transform: var(--_place) scale(1); opacity: 1; }
}
@keyframes orbux-recipe-scan {
  0% { transform: var(--_place) translateX(calc(var(--_amp, 1) * -52%)) scale(.72); opacity: .22; }
  50% { opacity: 1; }
  100% { transform: var(--_place) translateX(calc(var(--_amp, 1) * 52%)) scale(1); opacity: .22; }
}
@keyframes orbux-recipe-shuffle {
  0%, 100% { transform: var(--_place) translate(var(--_offset), calc(var(--_amp, 1) * -18%)); opacity: .46; }
  50% { transform: var(--_place) translate(var(--_offset-reverse), calc(var(--_amp, 1) * 18%)); opacity: 1; }
}
@keyframes orbux-recipe-spiral {
  0% { transform: var(--_place) rotate(0deg) scale(var(--_scale, .58)); opacity: .35; }
  50% { opacity: 1; }
  100% { transform: var(--_place) rotate(360deg) scale(1); opacity: .35; }
}
@keyframes orbux-recipe-switch {
  0%, 100% { transform: var(--_place) rotate(calc(var(--_swing, 1) * -45deg)) scale(var(--_scale, .72)); opacity: .48; }
  50% { transform: var(--_place) rotate(calc(var(--_swing, 1) * 45deg)) scale(1); opacity: 1; }
}
@keyframes orbux-recipe-weave {
  0%, 100% { transform: var(--_place) translateY(calc(var(--_amp, 1) * -24%)) rotate(-8deg); opacity: .4; }
  50% { transform: var(--_place) translateY(calc(var(--_amp, 1) * 24%)) rotate(8deg); opacity: 1; }
}
@keyframes orbux-recipe-spin {
  from { transform: var(--_place) rotate(0turn); }
  to { transform: var(--_place) rotate(1turn); }
}
@keyframes orbux-recipe-breathe {
  0%, 100% { transform: var(--_place) scale(.97); opacity: .45; }
  50% { transform: var(--_place) scale(1); opacity: 1; }
}
/* layout-specific motion renderings: the same motion vocabulary expressed
   where the generic keyframes would be invisible or shred the geometry */
@keyframes orbux-recipe-fold-y {
  0%, 100% { transform: var(--_place) scaleY(.3); opacity: .48; }
  50% { transform: var(--_place) scaleY(1); opacity: 1; }
}
@keyframes orbux-recipe-sway {
  0%, 100% { transform: var(--_place) translate(calc(var(--_amp, 1) * 12%), 0); }
  25% { transform: var(--_place) translate(0, calc(var(--_amp, 1) * 12%)); }
  50% { transform: var(--_place) translate(calc(var(--_amp, 1) * -12%), 0); }
  75% { transform: var(--_place) translate(0, calc(var(--_amp, 1) * -12%)); }
}
@keyframes orbux-recipe-equalize {
  0%, 100% { transform: var(--_place) scaleY(.35); opacity: .6; }
  50% { transform: var(--_place) scaleY(1); opacity: 1; }
}

:host([data-state="streaming"]) { --_duration: .72s; }
:host([data-state="streaming"]) .stage { transform:scale(.96); }
:host([data-state="tool-calling"]) .piece { border-radius:22%;animation-timing-function:steps(4,end); }
:host([data-state="idle"]) .piece,
:host([data-state="waiting"]) .piece { animation:none; }
:host([data-state="idle"]) .stage { opacity:.54; }
:host([data-state="waiting"]) .stage { opacity:.72;transform:scale(.94); }
:host([data-state="waiting"]) .piece:nth-child(even) { opacity:.24; }

:host([data-state="done"]) .piece,
:host([data-state="error"]) .piece,
:host([data-state="cancelled"]) .piece { animation:none; }
:host([data-state="done"]) .piece { background:var(--orbux-color-success,#22c55e);border-color:var(--orbux-color-success,#22c55e); }
:host([data-state="error"]) .piece { background:var(--orbux-color-error,#ef4444);border-color:var(--orbux-color-error,#ef4444); }
/* User-initiated stop: neutral, no success/failure color, quietly settled. */
:host([data-state="cancelled"]) .piece { background:var(--orbux-color-cancelled,#94a3b8);border-color:var(--orbux-color-cancelled,#94a3b8); }
:host([data-state="done"]) .stage { animation:orbux-recipe-done 220ms var(--_ease-out) 1; }
:host([data-state="error"]) .stage { animation:orbux-recipe-error 200ms var(--_ease-out) 1; }
:host([data-state="cancelled"]) .stage { animation:orbux-recipe-cancel 200ms var(--_ease-out) 1; }
@keyframes orbux-recipe-done { 50% { transform:scale(1.055); } }
@keyframes orbux-recipe-error { 35% { transform:translateX(-4%); } 70% { transform:translateX(4%); } }
@keyframes orbux-recipe-cancel { 55% { transform:scale(.955); } }
:host([data-settled="true"]) .stage { animation:none; }

:host([data-paused="true"]) .piece { animation-play-state:paused; }
:host([data-reduced-motion="true"]) .piece,
:host([data-reduced-motion="true"]) .stage { animation:none !important; }
:host([data-reduced-motion="true"][data-state="thinking"]) .piece:nth-child(odd) { opacity:.58; }
:host([data-reduced-motion="true"][data-state="streaming"]) .stage { transform:scale(.94); }
:host([data-reduced-motion="true"][data-state="tool-calling"]) .piece { border-radius:18%; }
:host([data-reduced-motion="true"][data-state="waiting"]) .piece:nth-child(even) { opacity:.18; }
`;

const MOTION_STYLES: Record<Motion, string> = {
  drift: /* css */ `.piece { animation-name: orbux-recipe-drift; }`,
  fold: /* css */ `.piece { animation-name: orbux-recipe-fold; }`,
  march: /* css */ `.piece { animation-name: orbux-recipe-march; animation-timing-function:steps(4,end); }`,
  orbit: /* css */ `.piece { animation-name: orbux-recipe-orbit; animation-timing-function:linear; }`,
  pulse: /* css */ `.piece { animation-name: orbux-recipe-pulse; }`,
  scan: /* css */ `.piece { animation-name: orbux-recipe-scan; animation-timing-function:linear; }`,
  shuffle: /* css */ `.piece { animation-name: orbux-recipe-shuffle; }`,
  spiral: /* css */ `.piece { animation-name: orbux-recipe-spiral; }`,
  switch: /* css */ `.piece { animation-name: orbux-recipe-switch; animation-timing-function:steps(2,end); }`,
  weave: /* css */ `.piece { animation-name: orbux-recipe-weave; }`,
};

const LAYOUT_STYLES: Record<Layout, string> = {
  beads: /* css */ `
.stage{display:flex;align-items:center;justify-content:center;gap:9%}.piece{position:relative;inline-size:12%;aspect-ratio:1;border-radius:50%;--_radius:-60%}
:host([data-form="helix"]) .piece:nth-child(even){translate:0 45%}:host([data-form="helix"]) .piece:nth-child(odd){translate:0 -45%}
:host([data-form="cascade"]) .piece{inline-size:9%}.piece:nth-child(2n){animation-direction:reverse}
`,
  bars: /* css */ `
.stage{display:flex;align-items:center;justify-content:center;gap:7%;padding:12%}.piece{position:relative;inline-size:9%;block-size:72%;border-radius:999px;transform-origin:center;--_amp:.7;--_swing:.5}
:host([data-form="waveform"]) .piece{inline-size:7%;block-size:calc(28% + var(--_i) * 7%)}
/* revolving offsets fight flex bar layout — orbit becomes a circular sway and
   spiral a staggered scaleY helix wave */
:host([data-motion="orbit"]) .piece{animation-name:orbux-recipe-sway;animation-timing-function:linear}
:host([data-motion="spiral"]) .piece{animation-name:orbux-recipe-equalize;animation-timing-function:var(--_ease-in-out)}
`,
  grid: /* css */ `
.stage{grid-template-columns:repeat(3,1fr);gap:9%;padding:17%}.piece{inline-size:100%;aspect-ratio:1;border-radius:50%;--_radius:-65%}
:host([data-form="mesh"]) .piece{border-radius:22%;background:transparent;border:2px solid var(--orbux-color,#6366f1);box-shadow:none}
:host([data-form="glyph"]) .stage{grid-template-columns:repeat(2,1fr);padding:22%;rotate:45deg}:host([data-form="glyph"]) .piece{border-radius:18%}
/* staggered circling reads as a scattered grid — revolve in unison instead */
:host([data-motion="orbit"]) .piece{animation-delay:0s}
`,
  orbit: /* css */ `
.stage::before{content:"";position:absolute;inset:18%;border:1px solid color-mix(in srgb,var(--orbux-color,#6366f1) 28%,transparent);border-radius:50%}
/* every piece holds a static ring position (--_place); non-orbit motions play
   on top of it, and the orbit keyframes revolve at the same --_radius */
.piece{position:absolute;inset:42%;border-radius:50%;--_radius:-200%;--_place:rotate(var(--_angle)) translateY(var(--_radius));--_amp:.6;transform:var(--_place)}
:host([data-form="vortex"]) .piece{--_radius:calc(-140% - var(--_i) * 15%)}
:host([data-form="vortex"]) .stage::before{display:none}
:host([data-form="tracer"]) .piece:first-child{inset:18%;background:transparent;border:2px solid color-mix(in srgb,var(--orbux-color,#6366f1) 32%,transparent);box-shadow:none;--_place:translate(0);--_radius:0%;animation-name:orbux-recipe-breathe;animation-timing-function:var(--_ease-in-out)}
`,
  petals: /* css */ `.piece{position:absolute;inset:12% 40% 50%;border-radius:80% 20% 70% 30%;transform-origin:50% 100%;rotate:var(--_angle);--_amp:.5;--_swing:.5;--_radius:0%}
/* petals already sit at --_angle; a staggered revolve would fold them onto
   each other, so the whole bloom sweeps in unison */
:host([data-motion="orbit"]) .piece{animation-delay:0s}`,
  prism: /* css */ `.piece{position:absolute;inline-size:48%;aspect-ratio:1;clip-path:polygon(50% 0,100% 100%,0 100%);opacity:.68;--_amp:.5;--_swing:.5;--_radius:-24%}.piece:nth-child(2){rotate:120deg}.piece:nth-child(3){rotate:240deg}
:host([data-motion="orbit"]) .piece{animation-delay:0s}`,
  rings: /* css */ `
.piece{position:absolute;inset:calc(12% + var(--_i) * 9%);border-radius:50%;background:transparent;border:2px solid var(--orbux-color,#6366f1);box-shadow:0 0 8px color-mix(in srgb,var(--orbux-color-2,#a855f7) 42%,transparent);--_amp:.35;--_scale:.88;--_swing:.6}
:host([data-form="halo"]) .piece{border-inline-start-color:transparent;border-block-end-color:var(--orbux-color-2,#a855f7)}:host([data-form="portal"]) .piece:nth-child(even){border-style:dashed}
/* fold scaleX collapses empty rings — fold flat on the Y axis instead */
:host([data-motion="fold"]) .piece{animation-name:orbux-recipe-fold-y}
/* revolving offsets shred concentric rings — spin them in place, opening an
   arc gap on the uniform circles so the rotation reads */
:host([data-motion="orbit"]) .piece{animation-name:orbux-recipe-spin;animation-timing-function:linear}
:host([data-motion="orbit"][data-form="sonar"]) .piece,
:host([data-motion="orbit"][data-form="ripple"]) .piece,
:host([data-motion="spiral"][data-form="sonar"]) .piece,
:host([data-motion="spiral"][data-form="ripple"]) .piece{border-block-start-color:transparent}
`,
  signal: /* css */ `
.stage{display:flex;align-items:flex-end;justify-content:center;gap:7%;padding:20% 15%}.piece{position:relative;inline-size:9%;block-size:calc(25% + var(--_i) * 11%);border-radius:999px;transform-origin:center bottom;--_amp:.7;--_swing:.5}
:host([data-form="beacon"]) .stage{align-items:center}
/* beacon spokes pivot exactly on the host center so the wheel stays contained */
:host([data-form="beacon"]) .piece{position:absolute;inline-size:7%;block-size:34%;inset-block-start:16%;inset-inline-start:46.5%;transform-origin:50% 100%;rotate:var(--_angle);--_amp:.4}
:host([data-motion="orbit"]) .piece{animation-name:orbux-recipe-sway;animation-timing-function:linear}
:host([data-motion="spiral"]) .piece{animation-name:orbux-recipe-equalize;animation-timing-function:var(--_ease-in-out)}
:host([data-motion="orbit"][data-form="beacon"]) .piece{animation-name:orbux-recipe-spin;animation-timing-function:linear;animation-delay:0s}
:host([data-motion="spiral"][data-form="beacon"]) .piece{animation-name:orbux-recipe-spiral;animation-timing-function:var(--_ease-in-out)}
`,
  thread: /* css */ `
.stage{display:flex;flex-direction:column;justify-content:center;gap:9%;padding:12%}.piece{position:relative;inline-size:calc(100% - var(--_i) * 7%);block-size:5%;border-radius:999px;transform-origin:left center;--_amp:.35;--_swing:.2}
:host([data-motion="orbit"]) .piece{animation-name:orbux-recipe-sway;animation-timing-function:linear}
:host([data-motion="spiral"]) .piece{animation-name:orbux-recipe-equalize;animation-timing-function:var(--_ease-in-out)}
`,
};

const validLayouts = new Set<Layout>(Object.keys(LAYOUT_STYLES) as Layout[]);
const recipeDefinitions = createRecipeDefinitions(recipeCatalog);
const stylesheetCache = new Map<string, CSSStyleSheet>();

function createRecipeDefinitions(
  source: typeof recipeCatalog,
): ReadonlyMap<string, Readonly<GeneratedRecipeDefinition>> {
  if (source.version !== 1)
    throw new Error(`Unsupported recipe catalog version: ${source.version}`);
  const definitions = new Map<string, Readonly<GeneratedRecipeDefinition>>();
  const seenMotions = new Set<string>();
  const seenForms = new Set<string>();

  for (const motion of source.motions) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(motion) || seenMotions.has(motion)) {
      throw new Error(`Invalid or duplicate generated motion: ${motion}`);
    }
    if (!MOTION_STYLES[motion]) throw new Error(`Generated motion has no styles: ${motion}`);
    seenMotions.add(motion);
  }

  for (const form of source.forms) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.id) || seenForms.has(form.id)) {
      throw new Error(`Invalid or duplicate generated form: ${form.id}`);
    }
    if (!Number.isInteger(form.count) || form.count < 1 || form.count > 24) {
      throw new Error(`Generated form has an invalid piece count: ${form.id}`);
    }
    if (!validLayouts.has(form.layout)) {
      throw new Error(`Generated form has an unknown layout: ${form.id}`);
    }
    seenForms.add(form.id);
    for (const motion of source.motions) {
      const id = `${motion}-${form.id}`;
      definitions.set(
        id,
        Object.freeze({
          id,
          motion,
          form: form.id,
          count: form.count,
          layout: form.layout,
        }),
      );
    }
  }

  return definitions;
}

/** Resolve and validate a generated recipe through the catalog's canonical interface. */
export function getGeneratedRecipe(recipeId: string): Readonly<GeneratedRecipeDefinition> {
  const recipe = recipeDefinitions.get(recipeId);
  if (!recipe) throw new TypeError(`Unknown generated loader recipe: ${recipeId}`);
  return recipe;
}

function supportsSharedStylesheets(root: ShadowRoot): boolean {
  return (
    typeof CSSStyleSheet !== 'undefined' &&
    'replaceSync' in CSSStyleSheet.prototype &&
    'adoptedStyleSheets' in root
  );
}

function getStylesheet(key: string, css: string): CSSStyleSheet {
  const cached = stylesheetCache.get(key);
  if (cached) return cached;
  const stylesheet = new CSSStyleSheet();
  stylesheet.replaceSync(css);
  stylesheetCache.set(key, stylesheet);
  return stylesheet;
}

function installRecipeStyles(root: ShadowRoot, recipe: Readonly<GeneratedRecipeDefinition>): void {
  const motionStyles = MOTION_STYLES[recipe.motion];
  const layoutStyles = LAYOUT_STYLES[recipe.layout];
  if (!motionStyles || !layoutStyles) throw new Error(`Incomplete recipe styles: ${recipe.id}`);
  const styles = [
    ['common', COMMON_STYLES],
    [`motion:${recipe.motion}`, motionStyles],
    [`layout:${recipe.layout}`, layoutStyles],
  ] as const;

  if (supportsSharedStylesheets(root)) {
    root.adoptedStyleSheets = [
      ...root.adoptedStyleSheets,
      ...styles.map(([key, css]) => getStylesheet(key, css)),
    ];
    return;
  }

  for (const [key, css] of styles) {
    const style = document.createElement('style');
    style.dataset.recipeStyle = key;
    style.textContent = css;
    root.append(style);
  }
}

/** Shared implementation behind every generated loader adapter. */
export abstract class GeneratedLoaderElement extends OrbuxElement {
  protected abstract get recipe(): Readonly<GeneratedRecipeDefinition>;

  protected build(): void {
    const recipe = this.recipe;
    this.dataset.form = recipe.form;
    this.dataset.motion = recipe.motion;
    this.dataset.layout = recipe.layout;
    installRecipeStyles(this.root, recipe);

    const stage = document.createElement('span');
    stage.className = 'stage';
    stage.setAttribute('part', 'stage');
    for (let index = 0; index < recipe.count; index++) {
      const piece = document.createElement('i');
      piece.className = 'piece';
      piece.setAttribute('part', 'piece');
      piece.style.setProperty('--_i', String(index));
      piece.style.setProperty('--_n', String(recipe.count));
      piece.style.setProperty('--_angle', `${(360 / recipe.count) * index}deg`);
      const offset = (index - (recipe.count - 1) / 2) * 4;
      piece.style.setProperty('--_offset', `${offset}%`);
      piece.style.setProperty('--_offset-reverse', `${-offset}%`);
      stage.append(piece);
    }
    this.root.append(stage);
  }
}

export interface GeneratedLoaderConstructor {
  new (): GeneratedLoaderElement;
}

/** Define the immutable custom-element adapter for one canonical recipe. */
export function defineGeneratedLoader(recipeId: string): GeneratedLoaderConstructor {
  const recipe = getGeneratedRecipe(recipeId);
  const tag = `orbux-${recipe.id}`;
  class RecipeLoader extends GeneratedLoaderElement {
    protected get recipe(): Readonly<GeneratedRecipeDefinition> {
      return recipe;
    }
  }
  if (typeof customElements !== 'undefined' && !customElements.get(tag)) {
    customElements.define(tag, RecipeLoader);
  }
  return RecipeLoader;
}
