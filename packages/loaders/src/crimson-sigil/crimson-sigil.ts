import { OrbuxElement } from '@orbux/core';

const STYLES = /* css */ `
:host { --_tone: var(--orbux-color, #ef3340); --_dur: 3.4s; }
.sigil { position:relative;inline-size:100%;block-size:100%;display:grid;place-items:center;filter:drop-shadow(0 0 8px color-mix(in srgb,var(--_tone) 58%,transparent)); }
.eye { position:absolute;inset:8%;border-radius:58% 42% 58% 42%;overflow:hidden;background:radial-gradient(circle at 50% 50%,#09090b 0 12%,transparent 13%),radial-gradient(circle at 50% 50%,transparent 0 34%,#09090b 35% 38%,transparent 39%),radial-gradient(circle at 38% 30%,color-mix(in srgb,var(--_tone) 60%,white),var(--_tone) 42%,color-mix(in srgb,var(--_tone) 58%,#09090b) 76%);border:2px solid color-mix(in srgb,var(--_tone) 78%,#09090b);transform:rotate(-8deg); }
.eye::after { content:"";position:absolute;inset:7%;border-radius:50%;box-shadow:inset 0 0 15px #09090b66; }
.iris { position:absolute;inset:17%;border-radius:50%;animation:orbux-crimson-turn calc(var(--_dur) * var(--orbux-speed-scale)) linear infinite; }
.mark { position:absolute;left:45%;top:-1%;inline-size:13%;aspect-ratio:1;border-radius:50%;background:#09090b;transform-origin:42% 385%;rotate:var(--_angle); }
.mark::after { content:"";position:absolute;inset:-12% -45% 38% 35%;border-block-start:3px solid #09090b;border-radius:50%;transform:rotate(30deg); }
.pupil { position:absolute;inset:41%;border-radius:50%;background:#050506;box-shadow:0 0 0 2px color-mix(in srgb,var(--_tone) 72%,white); }
@keyframes orbux-crimson-turn { to { transform:rotate(360deg); } }
@keyframes orbux-crimson-focus { 50% { transform:rotate(-8deg) scale(.94); } }
@keyframes orbux-crimson-done { 50% { transform:scale(1.055); } }
@keyframes orbux-crimson-error { 35% { transform:translateX(-4%); } 70% { transform:translateX(4%); } }
:host([data-state="streaming"]) { --_dur:1.7s; }
:host([data-state="streaming"]) .eye { animation:orbux-crimson-focus .8s cubic-bezier(.77,0,.175,1) infinite; }
:host([data-state="tool-calling"]) .iris { animation-direction:reverse; }
:host([data-state="tool-calling"]) .pupil { border-radius:22%; }
:host([data-state="idle"]) .iris,:host([data-state="waiting"]) .iris { animation:none; }
:host([data-state="idle"]) .sigil { opacity:.55; }
:host([data-state="waiting"]) .eye { transform:rotate(-8deg) scale(.94); }
:host([data-state="done"]) { --_tone:var(--orbux-color-success,#22c55e); }
:host([data-state="error"]) { --_tone:var(--orbux-color-error,#ef4444); }
:host([data-state="done"]) .iris,:host([data-state="error"]) .iris { animation:none; }
:host([data-state="done"]) .sigil { animation:orbux-crimson-done 220ms cubic-bezier(.23,1,.32,1) 1; }
:host([data-state="error"]) .sigil { animation:orbux-crimson-error 200ms cubic-bezier(.23,1,.32,1) 1; }
:host([data-settled="true"]) .sigil { animation:none; }
:host([data-paused="true"]) * { animation-play-state:paused !important; }
:host([data-reduced-motion="true"]) * { animation:none !important; }
:host([data-reduced-motion="true"][data-state="streaming"]) .iris { transform:rotate(28deg); }
:host([data-reduced-motion="true"][data-state="tool-calling"]) .pupil { border-radius:22%; }
`;

export class OrbuxCrimsonSigil extends OrbuxElement {
  protected build(): void {
    const style = document.createElement('style');
    style.textContent = STYLES;
    const sigil = document.createElement('div');
    sigil.className = 'sigil';
    sigil.setAttribute('part', 'sigil');
    sigil.innerHTML = `<span class="eye"><span class="iris"><i class="mark" style="--_angle:0deg"></i><i class="mark" style="--_angle:120deg"></i><i class="mark" style="--_angle:240deg"></i></span><i class="pupil"></i></span>`;
    this.root.append(style, sigil);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-crimson-sigil'))
  customElements.define('orbux-crimson-sigil', OrbuxCrimsonSigil);
declare global {
  interface HTMLElementTagNameMap {
    'orbux-crimson-sigil': OrbuxCrimsonSigil;
  }
}
