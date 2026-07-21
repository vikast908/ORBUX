import { OrbuxElement, type OrbuxFrameInfo } from './base-element.js';
import type { AgentState } from './state.js';

const CANVAS_STYLES = /* css */ `
:host {
  inline-size: var(--orbux-width, var(--orbux-size, 96px));
  block-size: var(--orbux-height, var(--orbux-size, 96px));
  overflow: visible;
}
/* Keep the visual at this tier's default size when the show-label caption
   switches the host to auto sizing (the base frame rule falls back to 48px). */
:host([show-label]) .orbux-frame {
  inline-size: var(--orbux-width, var(--orbux-size, 96px));
  block-size: var(--orbux-height, var(--orbux-size, 96px));
}
canvas {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  background: transparent;
}
`;

/**
 * Base class for Canvas 2D loaders.
 *
 * Handles canvas creation, device-pixel-ratio scaling, resize, and the render
 * loop. Subclasses implement {@link Canvas2DElement.draw} (and optionally
 * `setup` / `onResize`). All drawing coordinates are in **logical (CSS)
 * pixels**: the context is pre-scaled by the device pixel ratio, so a loader
 * can treat `this.width` / `this.height` as its canvas size.
 *
 * Canvas loaders keep gentle motion in `idle` and `waiting`. The base still
 * pauses when offscreen, reduced-motion, or the tab is hidden.
 */
export abstract class Canvas2DElement extends OrbuxElement {
  protected usesRenderLoop = true;

  protected ctx: CanvasRenderingContext2D | null = null;
  /** Logical (CSS-pixel) width of the canvas. */
  protected width = 0;
  /** Logical (CSS-pixel) height of the canvas. */
  protected height = 0;
  /** Device pixel ratio in use (clamped to 2). */
  protected dpr = 1;

  #canvas: HTMLCanvasElement | null = null;
  #ro: ResizeObserver | null = null;
  #ready = false;
  #lastElapsed = 0;
  #colorCache = new Map<string, string | null>();

  protected build(): void {
    const style = document.createElement('style');
    style.textContent = CANVAS_STYLES + this.canvasStyles();
    const canvas = document.createElement('canvas');
    canvas.setAttribute('part', 'canvas');
    this.#canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.root.append(style, canvas);

    this.#observeResize();
    this.#resize();
    this.setup();
    this.#ready = true;
    this.#paint(0);
  }

  #resize(): void {
    const canvas = this.#canvas;
    const ctx = this.ctx;
    if (!canvas || !ctx) return;
    this.dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    // Measure the canvas itself (100% of its box) rather than the host, so the
    // optional `show-label` caption can share the host without distorting size.
    this.width = Math.max(1, canvas.clientWidth || this.clientWidth);
    this.height = Math.max(1, canvas.clientHeight || this.clientHeight);
    const nextW = Math.round(this.width * this.dpr);
    const nextH = Math.round(this.height * this.dpr);
    const sizeChanged = canvas.width !== nextW || canvas.height !== nextH;
    if (sizeChanged) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (sizeChanged) this.onResize();
    if (this.#ready) this.#paint(0);
  }

  protected override keepAnimating(state: AgentState): boolean {
    return state === 'idle' || state === 'waiting';
  }

  #paint(dt: number): void {
    if (!this.ctx) return;
    this.draw({
      dt,
      elapsed: this.#lastElapsed,
      state: this.state,
      progress: this.progress,
      speed: this.speed,
      activity: this.activity,
    });
  }

  protected frame(info: OrbuxFrameInfo): void {
    this.#lastElapsed = info.elapsed;
    this.draw(info);
  }

  protected renderStatic(): void {
    this.#paint(0);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#observeResize();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#ro?.disconnect();
    this.#ro = null;
  }

  #observeResize(): void {
    if (this.#ro || typeof ResizeObserver === 'undefined') return;
    this.#ro = new ResizeObserver(() => this.#resize());
    this.#ro.observe(this);
  }

  // --------------------------------------------------------------- utilities

  /** Clear the whole canvas (logical pixels). */
  protected clear(): void {
    this.ctx?.clearRect(0, 0, this.width, this.height);
  }

  /** Read a themed CSS color (e.g. `--orbux-color`) with a fallback string. */
  protected cssColor(name: string, fallback: string): string {
    if (typeof getComputedStyle === 'undefined') return fallback;
    if (!this.#colorCache.has(name)) {
      const value = getComputedStyle(this).getPropertyValue(name).trim();
      this.#colorCache.set(name, value || null);
    }
    return this.#colorCache.get(name) ?? fallback;
  }

  protected override onThemeChange(): void {
    this.#colorCache.clear();
  }

  // --------------------------------------------------------- subclass hooks

  /** Optional extra styles appended to the shadow root. */
  protected canvasStyles(): string {
    return '';
  }
  /** Called once, after the canvas & context are ready. */
  protected setup(): void {}
  /** Called after every resize (with `width`/`height` updated). */
  protected onResize(): void {}
  /** Draw a single frame. Coordinates are in logical (CSS) pixels. */
  protected abstract draw(info: OrbuxFrameInfo): void;
}
