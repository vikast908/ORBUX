import { OrbuxElement } from '@orbux/core';

/**
 * Comet Track — a bright comet tracing a rounded-square track. Fast while
 * calling a tool, medium while streaming, parked on an accent-green track on
 * `done`, red on `error`.
 */
const STYLES = /* css */ `
:host { --_dur: 2.4s; }
svg { inline-size: 100%; block-size: 100%; overflow: visible; }
.track {
  fill: none;
  stroke: color-mix(in srgb, var(--orbux-color, #6366f1) 30%, transparent);
  stroke-width: 6;
}
.comet {
  fill: none;
  stroke: var(--orbux-color-2, #a855f7);
  stroke-width: 6;
  stroke-linecap: round;
  stroke-dasharray: 42 258;
  filter: drop-shadow(0 0 5px var(--orbux-color-2, #a855f7));
  animation: orbux-comet calc(var(--_dur) * var(--orbux-speed-scale)) linear infinite;
}
@keyframes orbux-comet { to { stroke-dashoffset: -300; } }

/* ---- states ---- */
:host([data-state="thinking"])     { --_dur: 2.4s; }
:host([data-state="streaming"])    { --_dur: 1.5s; }
:host([data-state="tool-calling"]) { --_dur: 0.9s; }
:host([data-state="idle"]),
:host([data-state="waiting"])      { --_dur: 4.5s; }

:host([data-state="done"]) .comet { opacity: 0; }
:host([data-state="done"]) .track { stroke: var(--orbux-color-accent, #22c55e); }

:host([data-state="error"]) .comet { stroke: var(--orbux-color-accent, #ef4444); filter: drop-shadow(0 0 5px var(--orbux-color-accent, #ef4444)); }
:host([data-state="error"]) .track { stroke: color-mix(in srgb, var(--orbux-color-accent, #ef4444) 30%, transparent); }

:host([data-paused="true"]) .comet { animation-play-state: paused; }
:host([data-reduced-motion="true"]) .comet { animation: none !important; }
`;

export class OrbuxCometTrack extends OrbuxElement {
  protected build(): void {
    const style = document.createElement('style');
    style.textContent = STYLES;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.innerHTML =
      '<rect class="track" part="track" x="16" y="16" width="68" height="68" rx="22" pathLength="300"/>' +
      '<rect class="comet" part="comet" x="16" y="16" width="68" height="68" rx="22" pathLength="300"/>';
    this.root.append(style, svg);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-comet-track')) {
  customElements.define('orbux-comet-track', OrbuxCometTrack);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-comet-track': OrbuxCometTrack;
  }
}
