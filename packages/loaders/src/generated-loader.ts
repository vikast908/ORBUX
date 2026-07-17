import { OrbuxElement } from '@orbux/core';

type Layout =
  | 'bars'
  | 'beads'
  | 'grid'
  | 'orbit'
  | 'petals'
  | 'prism'
  | 'rings'
  | 'signal'
  | 'thread';

interface Form {
  count: number;
  layout: Layout;
}

const MOTIONS = new Set([
  'drift',
  'fold',
  'march',
  'orbit',
  'pulse',
  'scan',
  'shuffle',
  'spiral',
  'switch',
  'weave',
]);

const FORMS: Record<string, Form> = {
  halo: { count: 2, layout: 'rings' },
  beads: { count: 4, layout: 'beads' },
  columns: { count: 5, layout: 'bars' },
  matrix: { count: 9, layout: 'grid' },
  satellite: { count: 3, layout: 'orbit' },
  sonar: { count: 3, layout: 'rings' },
  waveform: { count: 7, layout: 'bars' },
  helix: { count: 7, layout: 'beads' },
  mesh: { count: 8, layout: 'grid' },
  tracer: { count: 2, layout: 'orbit' },
  beacon: { count: 6, layout: 'signal' },
  prism: { count: 3, layout: 'prism' },
  ripple: { count: 4, layout: 'rings' },
  signal: { count: 5, layout: 'signal' },
  bloom: { count: 6, layout: 'petals' },
  filament: { count: 5, layout: 'thread' },
  vortex: { count: 8, layout: 'orbit' },
  glyph: { count: 4, layout: 'grid' },
  portal: { count: 3, layout: 'rings' },
  cascade: { count: 6, layout: 'beads' },
};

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
  background: linear-gradient(145deg, var(--orbux-color-2, #a855f7), var(--orbux-color, #6366f1));
  box-shadow: 0 0 10px color-mix(in srgb, var(--orbux-color, #6366f1) 38%, transparent);
  animation-duration: calc(var(--_duration) * var(--orbux-speed-scale));
  animation-delay: var(--_delay);
  animation-iteration-count: infinite;
  animation-timing-function: var(--_ease-in-out);
  will-change: transform, opacity;
}

:host([data-motion="drift"]) .piece { animation-name: orbux-recipe-drift; }
:host([data-motion="fold"]) .piece { animation-name: orbux-recipe-fold; transform-origin:left center; }
:host([data-motion="march"]) .piece { animation-name: orbux-recipe-march; animation-timing-function:steps(4,end); }
:host([data-motion="orbit"]) .piece { animation-name: orbux-recipe-orbit; animation-timing-function:linear; }
:host([data-motion="pulse"]) .piece { animation-name: orbux-recipe-pulse; }
:host([data-motion="scan"]) .piece { animation-name: orbux-recipe-scan; animation-timing-function:linear; }
:host([data-motion="shuffle"]) .piece { animation-name: orbux-recipe-shuffle; }
:host([data-motion="spiral"]) .piece { animation-name: orbux-recipe-spiral; }
:host([data-motion="switch"]) .piece { animation-name: orbux-recipe-switch; animation-timing-function:steps(2,end); }
:host([data-motion="weave"]) .piece { animation-name: orbux-recipe-weave; }

@keyframes orbux-recipe-drift {
  0%, 100% { transform: translateX(-28%); opacity:.42; }
  50% { transform: translateX(28%); opacity:1; }
}
@keyframes orbux-recipe-fold {
  0%, 100% { transform: scaleX(.42) rotate(-4deg); opacity:.48; }
  50% { transform: scaleX(1) rotate(4deg); opacity:1; }
}
@keyframes orbux-recipe-march {
  0%, 100% { transform: translateY(24%); opacity:.38; }
  50% { transform: translateY(-24%); opacity:1; }
}
@keyframes orbux-recipe-orbit {
  from { transform: rotate(var(--_angle)) translateY(-145%); }
  to { transform: rotate(calc(var(--_angle) + 360deg)) translateY(-145%); }
}
@keyframes orbux-recipe-pulse {
  0%, 100% { transform: scale(.62); opacity:.38; }
  50% { transform: scale(1); opacity:1; }
}
@keyframes orbux-recipe-scan {
  0% { transform: translateX(-52%) scale(.72); opacity:.22; }
  50% { opacity:1; }
  100% { transform: translateX(52%) scale(1); opacity:.22; }
}
@keyframes orbux-recipe-shuffle {
  0%, 100% { transform: translate(var(--_offset), -18%); opacity:.46; }
  50% { transform: translate(var(--_offset-reverse), 18%); opacity:1; }
}
@keyframes orbux-recipe-spiral {
  0% { transform: rotate(0) scale(.58); opacity:.35; }
  50% { opacity:1; }
  100% { transform: rotate(360deg) scale(1); opacity:.35; }
}
@keyframes orbux-recipe-switch {
  0%, 100% { transform: rotate(-45deg) scale(.72); opacity:.48; }
  50% { transform: rotate(45deg) scale(1); opacity:1; }
}
@keyframes orbux-recipe-weave {
  0%, 100% { transform: translateY(-24%) rotate(-8deg); opacity:.4; }
  50% { transform: translateY(24%) rotate(8deg); opacity:1; }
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
:host([data-state="error"]) .piece { animation:none; }
:host([data-state="done"]) .piece { background:var(--orbux-color-success,#22c55e);border-color:var(--orbux-color-success,#22c55e); }
:host([data-state="error"]) .piece { background:var(--orbux-color-error,#ef4444);border-color:var(--orbux-color-error,#ef4444); }
:host([data-state="done"]) .stage { animation:orbux-recipe-done 220ms var(--_ease-out) 1; }
:host([data-state="error"]) .stage { animation:orbux-recipe-error 200ms var(--_ease-out) 1; }
@keyframes orbux-recipe-done { 50% { transform:scale(1.055); } }
@keyframes orbux-recipe-error { 35% { transform:translateX(-4%); } 70% { transform:translateX(4%); } }
:host([data-settled="true"]) .stage { animation:none; }

:host([data-paused="true"]) .piece { animation-play-state:paused; }
:host([data-reduced-motion="true"]) .piece,
:host([data-reduced-motion="true"]) .stage { animation:none !important; }
:host([data-reduced-motion="true"][data-state="thinking"]) .piece:nth-child(odd) { opacity:.58; }
:host([data-reduced-motion="true"][data-state="streaming"]) .stage { transform:scale(.94); }
:host([data-reduced-motion="true"][data-state="tool-calling"]) .piece { border-radius:18%; }
:host([data-reduced-motion="true"][data-state="waiting"]) .piece:nth-child(even) { opacity:.18; }
`;

const LAYOUT_STYLES: Record<Layout, string> = {
  beads: /* css */ `
.stage{display:flex;align-items:center;justify-content:center;gap:9%}.piece{position:relative;inline-size:12%;aspect-ratio:1;border-radius:50%}
:host([data-form="helix"]) .piece:nth-child(even){translate:0 45%}:host([data-form="helix"]) .piece:nth-child(odd){translate:0 -45%}
:host([data-form="cascade"]) .piece{inline-size:9%}.piece:nth-child(2n){animation-direction:reverse}
`,
  bars: /* css */ `
.stage{display:flex;align-items:center;justify-content:center;gap:7%;padding:12%}.piece{position:relative;inline-size:9%;block-size:72%;border-radius:999px;transform-origin:center}
:host([data-form="waveform"]) .piece{inline-size:7%;block-size:calc(28% + var(--_i) * 7%)}
`,
  grid: /* css */ `
.stage{grid-template-columns:repeat(3,1fr);gap:9%;padding:17%}.piece{inline-size:100%;aspect-ratio:1;border-radius:50%}
:host([data-form="mesh"]) .piece{border-radius:22%;background:transparent;border:2px solid var(--orbux-color,#6366f1);box-shadow:none}
:host([data-form="glyph"]) .stage{grid-template-columns:repeat(2,1fr);padding:22%;rotate:45deg}:host([data-form="glyph"]) .piece{border-radius:18%}
`,
  orbit: /* css */ `
.stage::before{content:"";position:absolute;inset:18%;border:1px solid color-mix(in srgb,var(--orbux-color,#6366f1) 28%,transparent);border-radius:50%}.piece{position:absolute;inset:42%;border-radius:50%;transform-origin:center 400%}
:host([data-form="tracer"]) .piece:first-child{inset:18%;background:transparent;border:2px solid color-mix(in srgb,var(--orbux-color,#6366f1) 32%,transparent);box-shadow:none}
`,
  petals: /* css */ `.piece{position:absolute;inset:24% 40%;border-radius:80% 20% 70% 30%;transform-origin:50% 100%;rotate:var(--_angle)}`,
  prism: /* css */ `.piece{position:absolute;inline-size:48%;aspect-ratio:1;clip-path:polygon(50% 0,100% 100%,0 100%);opacity:.68}.piece:nth-child(2){rotate:120deg}.piece:nth-child(3){rotate:240deg}`,
  rings: /* css */ `
.piece{position:absolute;inset:calc(12% + var(--_i) * 9%);border-radius:50%;background:transparent;border:2px solid var(--orbux-color,#6366f1);box-shadow:0 0 8px color-mix(in srgb,var(--orbux-color-2,#a855f7) 42%,transparent)}
:host([data-form="halo"]) .piece{border-inline-start-color:transparent;border-block-end-color:var(--orbux-color-2,#a855f7)}:host([data-form="portal"]) .piece:nth-child(even){border-style:dashed}
`,
  signal: /* css */ `
.stage{display:flex;align-items:flex-end;justify-content:center;gap:7%;padding:20% 15%}.piece{position:relative;inline-size:9%;block-size:calc(25% + var(--_i) * 11%);border-radius:999px;transform-origin:center bottom}
:host([data-form="beacon"]) .stage{align-items:center}:host([data-form="beacon"]) .piece{position:absolute;inline-size:7%;block-size:34%;transform-origin:50% 145%;rotate:var(--_angle)}
`,
  thread: /* css */ `.stage{display:flex;flex-direction:column;justify-content:center;gap:9%;padding:12%}.piece{position:relative;inline-size:calc(100% - var(--_i) * 7%);block-size:5%;border-radius:999px;transform-origin:left center}`,
};

/** Shared renderer for 200 structurally and kinetically distinct catalog recipes. */
export class GeneratedLoaderElement extends OrbuxElement {
  static recipeId = 'pulse-halo';

  protected build(): void {
    const [motionName = 'pulse', formName = 'halo'] = (
      this.constructor as typeof GeneratedLoaderElement
    ).recipeId.split('-');
    const form = FORMS[formName] ?? FORMS.halo;
    if (!form || !MOTIONS.has(motionName)) return;

    this.dataset.form = formName;
    this.dataset.motion = motionName;
    const style = document.createElement('style');
    style.textContent = COMMON_STYLES + LAYOUT_STYLES[form.layout];
    const stage = document.createElement('span');
    stage.className = 'stage';
    stage.setAttribute('part', 'stage');
    for (let index = 0; index < form.count; index++) {
      const piece = document.createElement('i');
      piece.className = 'piece';
      piece.setAttribute('part', 'piece');
      piece.style.setProperty('--_i', String(index));
      piece.style.setProperty('--_n', String(form.count));
      piece.style.setProperty('--_angle', `${(360 / form.count) * index}deg`);
      const offset = (index - (form.count - 1) / 2) * 4;
      piece.style.setProperty('--_offset', `${offset}%`);
      piece.style.setProperty('--_offset-reverse', `${-offset}%`);
      stage.append(piece);
    }
    this.root.append(style, stage);
  }
}

export type GeneratedLoaderConstructor = typeof GeneratedLoaderElement;

export function defineGeneratedLoader(tag: string, recipeId: string): GeneratedLoaderConstructor {
  class RecipeLoader extends GeneratedLoaderElement {}
  RecipeLoader.recipeId = recipeId;
  if (typeof customElements !== 'undefined' && !customElements.get(tag)) {
    customElements.define(tag, RecipeLoader);
  }
  return RecipeLoader;
}
