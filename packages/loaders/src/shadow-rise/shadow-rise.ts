import { OrbuxElement } from '@orbux/core';

const STYLES = /* css */ `
:host { --_tone:var(--orbux-color,#7c3aed);--_tone-2:var(--orbux-color-2,#22d3ee);--_dur:1.8s; }
.rise { position:relative;inline-size:100%;block-size:100%;overflow:hidden;filter:drop-shadow(0 0 8px color-mix(in srgb,var(--_tone) 65%,transparent)); }
.ground { position:absolute;inset:auto 12% 8%;block-size:16%;border-radius:50%;background:radial-gradient(ellipse,var(--_tone),transparent 68%);opacity:.7;animation:orbux-shadow-ground calc(1.2s * var(--orbux-speed-scale)) cubic-bezier(.77,0,.175,1) infinite; }
.crown { position:absolute;left:35%;bottom:20%;inline-size:30%;block-size:48%;clip-path:polygon(50% 0,61% 27%,82% 13%,76% 43%,100% 50%,72% 64%,70% 100%,30% 100%,28% 64%,0 50%,24% 43%,18% 13%,39% 27%);background:linear-gradient(to top,#090515 4%,color-mix(in srgb,var(--_tone) 76%,#05030a)); }
.crown::before,.crown::after { content:"";position:absolute;top:47%;inline-size:19%;block-size:5%;border-radius:999px;background:var(--_tone-2);box-shadow:0 0 7px var(--_tone-2); }
.crown::before { left:23%;transform:rotate(12deg); }.crown::after { right:23%;transform:rotate(-12deg); }
.wisp { position:absolute;left:calc(12% + var(--_i) * 12%);bottom:8%;inline-size:10%;block-size:45%;border-radius:70% 25% 65% 20%;background:linear-gradient(to top,var(--_tone),color-mix(in srgb,var(--_tone-2) 58%,transparent) 58%,transparent);transform-origin:center bottom;animation:orbux-shadow-rise calc(var(--_dur) * var(--orbux-speed-scale)) cubic-bezier(.23,1,.32,1) infinite;animation-delay:calc(var(--_i) * -160ms * var(--orbux-speed-scale));opacity:.65; }
@keyframes orbux-shadow-rise { 0%,100% { transform:translateY(16%) scaleY(.72) rotate(-4deg);opacity:.28; } 50% { transform:translateY(-18%) scaleY(1.08) rotate(5deg);opacity:.82; } }
@keyframes orbux-shadow-ground { 50% { transform:scaleX(.84);opacity:.42; } }
@keyframes orbux-shadow-done { 50% { transform:scale(1.055); } }
@keyframes orbux-shadow-error { 35% { transform:translateX(-4%); } 70% { transform:translateX(4%); } }
:host([data-state="streaming"]) { --_dur:1s; }
:host([data-state="tool-calling"]) .wisp { animation-timing-function:steps(4,end); }
:host([data-state="tool-calling"]) .crown { transform:scaleY(1.08); }
:host([data-state="idle"]) .wisp,:host([data-state="waiting"]) .wisp,:host([data-state="idle"]) .ground,:host([data-state="waiting"]) .ground { animation:none; }
:host([data-state="idle"]) .rise { opacity:.5; }
:host([data-state="waiting"]) .wisp { transform:translateY(12%) scaleY(.65);opacity:.3; }
:host([data-state="done"]) { --_tone:var(--orbux-color-success,#22c55e);--_tone-2:#bbf7d0; }
:host([data-state="error"]) { --_tone:var(--orbux-color-error,#ef4444);--_tone-2:#fda4af; }
:host([data-state="done"]) .wisp,:host([data-state="error"]) .wisp,:host([data-state="done"]) .ground,:host([data-state="error"]) .ground { animation:none; }
:host([data-state="done"]) .rise { animation:orbux-shadow-done 220ms cubic-bezier(.23,1,.32,1) 1; }
:host([data-state="error"]) .rise { animation:orbux-shadow-error 200ms cubic-bezier(.23,1,.32,1) 1; }
:host([data-settled="true"]) .rise { animation:none; }
:host([data-paused="true"]) * { animation-play-state:paused !important; }
:host([data-reduced-motion="true"]) * { animation:none !important; }
:host([data-reduced-motion="true"][data-state="streaming"]) .wisp:nth-child(even) { opacity:.85; }
`;

export class OrbuxShadowRise extends OrbuxElement {
  protected build(): void {
    const style = document.createElement('style');
    style.textContent = STYLES;
    const rise = document.createElement('div');
    rise.className = 'rise';
    rise.setAttribute('part', 'rise');
    rise.innerHTML = `<span class="ground"></span>${Array.from({ length: 7 }, (_, index) => `<i class="wisp" style="--_i:${index}"></i>`).join('')}<span class="crown"></span>`;
    this.root.append(style, rise);
  }
}
if (typeof customElements !== 'undefined' && !customElements.get('orbux-shadow-rise'))
  customElements.define('orbux-shadow-rise', OrbuxShadowRise);
declare global {
  interface HTMLElementTagNameMap {
    'orbux-shadow-rise': OrbuxShadowRise;
  }
}
