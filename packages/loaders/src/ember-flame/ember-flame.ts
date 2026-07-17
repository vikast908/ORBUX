import { OrbuxElement } from '@orbux/core';

const STYLES = /* css */ `
:host { --_tone:var(--orbux-color,#f97316);--_tone-2:var(--orbux-color-2,#facc15);--_dur:1.05s; }
.flame { position:relative;inline-size:100%;block-size:100%;display:grid;place-items:end center;filter:drop-shadow(0 0 9px color-mix(in srgb,var(--_tone) 62%,transparent)); }
.tongue { position:absolute;bottom:12%;left:calc(19% + var(--_i) * 11%);inline-size:28%;block-size:calc(50% + var(--_h));border-radius:70% 24% 62% 38%;clip-path:polygon(50% 0,86% 35%,100% 72%,73% 100%,28% 96%,0 72%,18% 36%);background:linear-gradient(to top,var(--_tone-2),var(--_tone) 58%,color-mix(in srgb,var(--_tone) 42%,transparent));transform-origin:50% 100%;animation:orbux-ember-flicker calc(var(--_dur) * var(--orbux-speed-scale)) cubic-bezier(.77,0,.175,1) infinite;animation-delay:calc(var(--_i) * -170ms * var(--orbux-speed-scale));opacity:.82; }
.tongue:nth-child(2n) { animation-direction:reverse;mix-blend-mode:screen; }
.ember { position:absolute;left:calc(18% + var(--_i) * 12%);bottom:18%;inline-size:5%;aspect-ratio:1;border-radius:50%;background:var(--_tone-2);animation:orbux-ember-lift calc((1.1s + var(--_i) * .08s) * var(--orbux-speed-scale)) cubic-bezier(.23,1,.32,1) infinite;animation-delay:calc(var(--_i) * -130ms); }
@keyframes orbux-ember-flicker { 0%,100% { transform:scale(.82,1) rotate(-5deg);opacity:.58; } 50% { transform:scale(1.02,.9) rotate(6deg);opacity:1; } }
@keyframes orbux-ember-lift { 0% { transform:translateY(0) scale(.72);opacity:.82; } 100% { transform:translateY(-650%) translateX(80%) scale(.42);opacity:0; } }
@keyframes orbux-ember-done { 50% { transform:scale(1.055); } }
@keyframes orbux-ember-error { 35% { transform:translateX(-4%); } 70% { transform:translateX(4%); } }
:host([data-state="streaming"]) { --_dur:.62s; }
:host([data-state="tool-calling"]) .tongue { animation-timing-function:steps(4,end); }
:host([data-state="idle"]) .tongue,:host([data-state="waiting"]) .tongue,:host([data-state="idle"]) .ember,:host([data-state="waiting"]) .ember { animation:none; }
:host([data-state="idle"]) .flame { opacity:.5; }
:host([data-state="waiting"]) .tongue { transform:scale(.78,.7);opacity:.4; }
:host([data-state="done"]) { --_tone:var(--orbux-color-success,#22c55e);--_tone-2:#bbf7d0; }
:host([data-state="error"]) { --_tone:var(--orbux-color-error,#ef4444);--_tone-2:#fbbf24; }
:host([data-state="done"]) .tongue,:host([data-state="error"]) .tongue,:host([data-state="done"]) .ember,:host([data-state="error"]) .ember { animation:none; }
:host([data-state="done"]) .flame { animation:orbux-ember-done 220ms cubic-bezier(.23,1,.32,1) 1; }
:host([data-state="error"]) .flame { animation:orbux-ember-error 200ms cubic-bezier(.23,1,.32,1) 1; }
:host([data-settled="true"]) .flame { animation:none; }
:host([data-paused="true"]) * { animation-play-state:paused !important; }
:host([data-reduced-motion="true"]) * { animation:none !important; }
:host([data-reduced-motion="true"][data-state="streaming"]) .tongue:nth-child(2n) { opacity:1; }
`;

export class OrbuxEmberFlame extends OrbuxElement {
  protected build(): void {
    const style = document.createElement('style');
    style.textContent = STYLES;
    const flame = document.createElement('div');
    flame.className = 'flame';
    flame.setAttribute('part', 'flame');
    flame.innerHTML = `${Array.from({ length: 4 }, (_, index) => `<i class="tongue" style="--_i:${index};--_h:${index % 2 ? '4%' : '14%'}"></i>`).join('')}${Array.from({ length: 6 }, (_, index) => `<b class="ember" style="--_i:${index}"></b>`).join('')}`;
    this.root.append(style, flame);
  }
}
if (typeof customElements !== 'undefined' && !customElements.get('orbux-ember-flame'))
  customElements.define('orbux-ember-flame', OrbuxEmberFlame);
declare global {
  interface HTMLElementTagNameMap {
    'orbux-ember-flame': OrbuxEmberFlame;
  }
}
