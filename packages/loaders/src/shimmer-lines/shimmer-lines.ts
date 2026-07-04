import { OrbuxElement } from '@orbux/core';

/**
 * Shimmer Lines — three skeleton text lines with a diagonal highlight sweeping
 * across them. The classic "generating a response" content-loading look.
 */
const STYLES = /* css */ `
:host {
  --_dur: 1.8s;
  --_track: color-mix(in srgb, var(--orbux-color, #6366f1) 20%, transparent);
  --_hi: color-mix(in srgb, var(--orbux-color-2, #a855f7) 60%, transparent);
}
.lines {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12%;
  inline-size: 100%;
  block-size: 100%;
  padding: 8% 6%;
}
.line {
  block-size: 14%;
  border-radius: 99px;
  background: linear-gradient(100deg, var(--_track) 30%, var(--_hi) 50%, var(--_track) 70%);
  background-size: 220% 100%;
  animation: orbux-shimmer calc(var(--_dur) * var(--orbux-speed-scale)) linear infinite;
}
.line:nth-child(1) { inline-size: 92%; }
.line:nth-child(2) { inline-size: 100%; }
.line:nth-child(3) { inline-size: 64%; }

@keyframes orbux-shimmer {
  0%   { background-position: 180% 0; }
  100% { background-position: -80% 0; }
}

/* ---- states ---- */
:host([data-state="thinking"])     { --_dur: 1.8s; }
:host([data-state="streaming"])    { --_dur: 0.9s; }
:host([data-state="tool-calling"]) { --_dur: 1.2s; }
:host([data-state="idle"])         { --_dur: 3s; }
:host([data-state="waiting"])      { --_dur: 2.6s; }

:host([data-state="done"]) .line {
  animation: none;
  background: color-mix(in srgb, var(--orbux-color-accent, #22c55e) 55%, transparent);
}
:host([data-state="error"]) .line {
  animation: none;
  background: color-mix(in srgb, var(--orbux-color-accent, #ef4444) 50%, transparent);
}

/* ---- run state ---- */
:host([data-paused="true"]) .line { animation-play-state: paused; }
:host([data-reduced-motion="true"]) .line {
  animation: none !important;
  background: var(--_track);
}
`;

export class OrbuxShimmerLines extends OrbuxElement {
  protected build(): void {
    const style = document.createElement('style');
    style.textContent = STYLES;
    const lines = document.createElement('div');
    lines.className = 'lines';
    lines.setAttribute('part', 'lines');
    for (let i = 0; i < 3; i++) {
      const line = document.createElement('span');
      line.className = 'line';
      line.setAttribute('part', 'line');
      lines.appendChild(line);
    }
    this.root.append(style, lines);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-shimmer-lines')) {
  customElements.define('orbux-shimmer-lines', OrbuxShimmerLines);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-shimmer-lines': OrbuxShimmerLines;
  }
}
