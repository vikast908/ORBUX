import { OrbuxElement } from '@orbux/core';

const STYLES = /* css */ `
:host { --_tone:var(--orbux-color,#94a3b8);--_tone-2:var(--orbux-color-2,#c4b5fd);--_dur:2.8s; }
.smoke { position:relative;inline-size:100%;block-size:100%;overflow:hidden;filter:drop-shadow(0 0 8px color-mix(in srgb,var(--_tone-2) 28%,transparent)); }
.puff { position:absolute;left:calc(8% + var(--_x));bottom:0;inline-size:calc(32% + var(--_s));aspect-ratio:1;border-radius:48% 52% 58% 42%;background:radial-gradient(circle at 36% 32%,color-mix(in srgb,var(--_tone) 66%,white),color-mix(in srgb,var(--_tone-2) 68%,var(--_tone)) 56%,color-mix(in srgb,var(--_tone) 26%,transparent) 76%,transparent 84%);filter:blur(1.5px);animation:orbux-smoke-rise calc((var(--_dur) + var(--_i) * .12s) * var(--orbux-speed-scale)) cubic-bezier(.23,1,.32,1) infinite;animation-delay:calc(var(--_i) * -390ms * var(--orbux-speed-scale)); }
.curl { position:absolute;inset:20%;border-radius:50%;border-inline-start:3px solid color-mix(in srgb,var(--_tone-2) 82%,transparent);border-block-start:2px solid color-mix(in srgb,var(--_tone) 72%,transparent);animation:orbux-smoke-curl calc(2.4s * var(--orbux-speed-scale)) linear infinite; }
@keyframes orbux-smoke-rise { 0% { transform:translateY(18%) translateX(-8%) scale(.72);opacity:.12; } 18% { opacity:.88; } 70% { opacity:.58; } 100% { transform:translateY(-190%) translateX(28%) scale(1.18);opacity:.08; } }
@keyframes orbux-smoke-curl { to { transform:rotate(360deg); } }
@keyframes orbux-smoke-done { 50% { transform:scale(1.055); } }
@keyframes orbux-smoke-error { 35% { transform:translateX(-4%); } 70% { transform:translateX(4%); } }
:host([data-state="streaming"]) { --_dur:1.55s; }
:host([data-state="tool-calling"]) .puff { animation-timing-function:steps(5,end); }
:host([data-state="idle"]) .puff,:host([data-state="waiting"]) .puff,:host([data-state="idle"]) .curl,:host([data-state="waiting"]) .curl { animation:none; }
:host([data-state="idle"]) .smoke { opacity:.45; }
:host([data-state="waiting"]) .puff { transform:translateY(-65%) scale(.82);opacity:.28; }
:host([data-state="done"]) { --_tone:var(--orbux-color-success,#22c55e);--_tone-2:#bbf7d0; }
:host([data-state="error"]) { --_tone:var(--orbux-color-error,#ef4444);--_tone-2:#fecaca; }
:host([data-state="done"]) .puff,:host([data-state="error"]) .puff,:host([data-state="done"]) .curl,:host([data-state="error"]) .curl { animation:none;opacity:.46; }
:host([data-state="done"]) .smoke { animation:orbux-smoke-done 220ms cubic-bezier(.23,1,.32,1) 1; }
:host([data-state="error"]) .smoke { animation:orbux-smoke-error 200ms cubic-bezier(.23,1,.32,1) 1; }
:host([data-settled="true"]) .smoke { animation:none; }
:host([data-paused="true"]) * { animation-play-state:paused !important; }
:host([data-reduced-motion="true"]) * { animation:none !important; }
:host([data-reduced-motion="true"]) .puff { transform:translateY(calc(var(--_i) * -16%));opacity:calc(.24 + var(--_i) * .06); }
`;

export class OrbuxSpectralSmoke extends OrbuxElement {
  protected build(): void {
    const style = document.createElement('style');
    style.textContent = STYLES;
    const smoke = document.createElement('div');
    smoke.className = 'smoke';
    smoke.setAttribute('part', 'smoke');
    const offsets = ['0%', '24%', '9%', '34%', '17%', '2%', '28%'];
    smoke.innerHTML = `${offsets.map((offset, index) => `<i class="puff" style="--_i:${index};--_x:${offset};--_s:${(index % 3) * 6}%;"></i>`).join('')}<span class="curl"></span>`;
    this.root.append(style, smoke);
  }
}
if (typeof customElements !== 'undefined' && !customElements.get('orbux-spectral-smoke'))
  customElements.define('orbux-spectral-smoke', OrbuxSpectralSmoke);
declare global {
  interface HTMLElementTagNameMap {
    'orbux-spectral-smoke': OrbuxSpectralSmoke;
  }
}
