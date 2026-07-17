import { OrbuxElement } from '@orbux/core';

/**
 * Wave Bars — five equalizer bars bouncing in a wave. Tall and fast while
 * streaming, calm while idle, flat green on done, jagged red on error.
 */
const STYLES = /* css */ `
:host { --_dur: 1s; --_min: 0.3; }
.bars {
  display: flex;
  gap: 12%;
  align-items: center;
  justify-content: center;
  inline-size: 100%;
  block-size: 100%;
}
.bar {
  inline-size: 11%;
  block-size: 72%;
  border-radius: 99px;
  transform: scaleY(var(--_min));
  background: linear-gradient(var(--orbux-color-2, #a855f7), var(--orbux-color, #6366f1));
  animation: orbux-wave calc(var(--_dur) * var(--orbux-speed-scale)) ease-in-out infinite;
}
.bar:nth-child(1) { animation-delay: calc(var(--_dur) * 0.0 * var(--orbux-speed-scale)); }
.bar:nth-child(2) { animation-delay: calc(var(--_dur) * 0.12 * var(--orbux-speed-scale)); }
.bar:nth-child(3) { animation-delay: calc(var(--_dur) * 0.24 * var(--orbux-speed-scale)); }
.bar:nth-child(4) { animation-delay: calc(var(--_dur) * 0.12 * var(--orbux-speed-scale)); }
.bar:nth-child(5) { animation-delay: calc(var(--_dur) * 0.0 * var(--orbux-speed-scale)); }

@keyframes orbux-wave {
  0%, 100% { transform: scaleY(var(--_min)); }
  50%      { transform: scaleY(1); }
}

/* ---- states ---- */
:host([data-state="thinking"])     { --_dur: 1s;    --_min: 0.32; }
:host([data-state="streaming"])    { --_dur: 0.55s; --_min: 0.16; }
:host([data-state="tool-calling"]) { --_dur: 0.7s;  --_min: 0.24; }
:host([data-state="idle"])         { --_dur: 2.2s;  --_min: 0.5; }
:host([data-state="waiting"])      { --_dur: 1.9s;  --_min: 0.55; }

:host([data-state="done"]) .bar {
  animation: none;
  transform: scaleY(0.42);
  background: var(--orbux-color-success, #22c55e);
}
:host([data-state="error"]) .bar {
  animation: none;
  background: var(--orbux-color-error, #ef4444);
}
:host([data-state="error"]) .bar:nth-child(1) { transform: scaleY(0.5); }
:host([data-state="error"]) .bar:nth-child(2) { transform: scaleY(0.95); }
:host([data-state="error"]) .bar:nth-child(3) { transform: scaleY(0.35); }
:host([data-state="error"]) .bar:nth-child(4) { transform: scaleY(0.8); }
:host([data-state="error"]) .bar:nth-child(5) { transform: scaleY(0.45); }

/* ---- run state ---- */
:host([data-paused="true"]) .bar { animation-play-state: paused; }
:host([data-reduced-motion="true"]) .bar { animation: none !important; transform: scaleY(0.6); }
`;

export class OrbuxWaveBars extends OrbuxElement {
  protected build(): void {
    const style = document.createElement('style');
    style.textContent = STYLES;
    const bars = document.createElement('div');
    bars.className = 'bars';
    bars.setAttribute('part', 'bars');
    for (let i = 0; i < 5; i++) {
      const bar = document.createElement('span');
      bar.className = 'bar';
      bar.setAttribute('part', 'bar');
      bars.appendChild(bar);
    }
    this.root.append(style, bars);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-wave-bars')) {
  customElements.define('orbux-wave-bars', OrbuxWaveBars);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-wave-bars': OrbuxWaveBars;
  }
}
