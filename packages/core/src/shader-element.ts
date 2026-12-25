import { OrbuxElement, type OrbuxFrameInfo } from './base-element.js';
import { damp } from './motion.js';
import { createGl, type SharedGl, type SharedProgram, sharedGl } from './shared-gl.js';
import { AGENT_STATES, type AgentState } from './state.js';

const GL_STYLES = /* css */ `
:host {
  inline-size: var(--orbux-width, var(--orbux-size, 140px));
  block-size: var(--orbux-height, var(--orbux-size, 140px));
  overflow: visible;
}
/* Keep the visual at this tier's default size when the show-label caption
   switches the host to auto sizing (the base frame rule falls back to 48px). */
:host([show-label]) .orbux-frame {
  inline-size: var(--orbux-width, var(--orbux-size, 140px));
  block-size: var(--orbux-height, var(--orbux-size, 140px));
}
canvas {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  background: transparent;
}
`;

/**
 * Base class for full-screen fragment-shader (WebGL) loaders.
 *
 * Handles a full-screen triangle, program compilation, DPR-aware resize, a
 * speed-scaled time accumulator, and a CSS fallback when WebGL is unavailable.
 * All loaders on a page draw through one shared context, and loaders with the same
 * shader share a program, so set every uniform in `paint`. A subclass that overrides
 * `setup` gets its own context instead, and may keep GL state there. Subclasses
 * implement:
 *  - {@link ShaderElement.fragmentSource}: the fragment shader
 *  - {@link ShaderElement.paint}: set per-frame uniforms (state-driven)
 *
 * The base automatically sets these uniforms if the shader declares them:
 *  - `uniform vec2  uRes;`      canvas resolution (device px)
 *  - `uniform float uTime;`     speed-scaled seconds
 *  - `uniform float uProgress;` 0..1, or -1 when unset
 *
 * Shaders output straight (non-premultiplied) alpha in `gl_FragColor` and may
 * use transparency for a soft edge / glow; blending is disabled so the buffer
 * holds exactly what the fragment writes.
 */
export abstract class ShaderElement extends OrbuxElement {
  protected usesRenderLoop = true;

  protected gl: WebGLRenderingContext | null = null;
  protected program: WebGLProgram | null = null;
  /** Speed-scaled accumulated time in seconds. */
  protected time = 0;

  #canvas: HTMLCanvasElement | null = null;
  #ro: ResizeObserver | null = null;
  #nearObserver: IntersectionObserver | null = null;
  #colorCache = new Map<string, [number, number, number] | null>();
  #displayProgress = -1;
  #target: CanvasRenderingContext2D | null = null;
  #context: SharedGl | null = null;
  #shared: SharedProgram | null = null;
  #releaseProgram: (() => void) | null = null;

  protected build(): void {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('part', 'canvas');
    const ownState = this.setup !== ShaderElement.prototype.setup;
    this.#context = ownState ? createGl() : sharedGl();
    this.#target = this.#context && canvas.getContext('2d');
    if (!this.#target) {
      this.#buildFallback();
      return;
    }
    this.#canvas = canvas;
    const style = document.createElement('style');
    style.textContent = GL_STYLES;
    this.root.append(style, canvas);
    this.#observeResize();
  }

  /** Compiling is costly, so a loader far down a long page waits until it is near. */
  #useProgramWhenNear(): void {
    if (typeof IntersectionObserver === 'undefined') {
      this.#useProgram();
      return;
    }
    this.#nearObserver = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        this.#nearObserver?.disconnect();
        this.#useProgram();
      },
      { rootMargin: '50%' },
    );
    this.#nearObserver.observe(this);
  }

  /** Ask for this loader's program. It may still be compiling, or be lost later. */
  #useProgram(): void {
    const context = this.#context;
    if (!context || !this.#canvas || this.#releaseProgram) return;
    this.gl = context.gl;
    const { shared, release } = context.use(this.fragmentSource(), () => this.#syncProgram());
    this.#shared = shared;
    this.#releaseProgram = release;
    this.#syncProgram();
  }

  #syncProgram(): void {
    const shared = this.#shared;
    if (!shared) return;
    if (shared.failed) {
      this.#dropProgram();
      this.#buildFallback();
      return;
    }
    if (shared.program === this.program) return;
    this.program = shared.program;
    if (this.gl && this.program) {
      this.gl.useProgram(this.program);
      this.setup(this.gl, this.program);
      this.#resize();
      this.renderStatic();
    }
    this.reconcileLoop();
  }

  #dropProgram(): void {
    this.#releaseProgram?.();
    this.#releaseProgram = null;
    this.#shared = null;
    this.gl = null;
    this.program = null;
    this.#ro?.disconnect();
    this.#ro = null;
  }

  #buildFallback(): void {
    this.usesRenderLoop = false;
    const style = document.createElement('style');
    style.textContent = `:host{inline-size:var(--orbux-width,var(--orbux-size,140px));block-size:var(--orbux-height,var(--orbux-size,140px));--_orbux-progress-angle:0deg;}
:host([show-label]) .orbux-frame{inline-size:var(--orbux-width,var(--orbux-size,140px));block-size:var(--orbux-height,var(--orbux-size,140px));}
.fallback{position:relative;inline-size:100%;block-size:100%;border-radius:50%;${this.fallbackBackground()}
animation:orbux-fb calc(2.6s * var(--orbux-speed-scale)) ease-in-out infinite;transition:filter 180ms ease,opacity 180ms ease;}
.fallback::after{content:"";position:absolute;inset:-5%;border-radius:50%;background:conic-gradient(from -90deg,var(--orbux-color-progress,var(--orbux-color,#6366f1)) var(--_orbux-progress-angle),transparent 0);mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 0);opacity:0}
:host([data-determinate]) .fallback::after{opacity:1}
:host([data-state="idle"]) .fallback{opacity:.72;filter:saturate(.65)}
:host([data-state="streaming"]) .fallback{filter:saturate(1.25) brightness(1.08)}
:host([data-state="tool-calling"]) .fallback{border-radius:36%;filter:hue-rotate(22deg)}
:host([data-state="waiting"]) .fallback{opacity:.62;filter:saturate(.5)}
:host([data-state="done"]) .fallback{background:var(--orbux-color-success,#22c55e);animation:orbux-fb-done 220ms ease-out 1}
:host([data-state="error"]) .fallback{background:var(--orbux-color-error,#ef4444);animation:orbux-fb-error 200ms ease-out 1}
@keyframes orbux-fb{0%,100%{transform:scale(.92);opacity:.85}50%{transform:scale(1);opacity:1}}
@keyframes orbux-fb-done{50%{transform:scale(1.08)}}
@keyframes orbux-fb-error{35%{transform:translateX(-4%)}70%{transform:translateX(4%)}}
:host([data-settled="true"]) .fallback{animation:none}
:host([data-paused="true"]) .fallback,:host([data-reduced-motion="true"]) .fallback{animation:none}`;
    const div = document.createElement('div');
    div.className = 'fallback';
    div.setAttribute('part', 'fallback');
    // A late failure swaps the canvas in place, keeping any caption around it.
    if (this.#canvas) this.#canvas.replaceWith(style, div);
    else this.root.append(style, div);
    this.#canvas = null;
  }

  #resize(): void {
    const canvas = this.#canvas;
    if (!canvas) return;
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    // Measure the canvas box rather than the host so the optional `show-label`
    // caption can share the host without distorting the shader's resolution.
    const cssW = canvas.clientWidth || this.clientWidth;
    const cssH = canvas.clientHeight || this.clientHeight;
    // Expensive shaders can cap their pixel count; the browser upscales the rest.
    const scale = dpr * Math.min(1, Math.sqrt(this.maxPixels() / (cssW * cssH * dpr * dpr || 1)));
    const w = Math.max(1, Math.round(cssW * scale));
    const h = Math.max(1, Math.round(cssH * scale));
    const sizeChanged = canvas.width !== w || canvas.height !== h;
    if (sizeChanged) {
      canvas.width = w;
      canvas.height = h;
    }
    // Resizing clears the canvas. Repaint now, because a settled or
    // offscreen loader has no upcoming frame to do it.
    if (sizeChanged || this.reducedMotion || this.paused) this.#render(0);
  }

  #render(dt: number): void {
    const gl = this.gl;
    const canvas = this.#canvas;
    if (!gl || !canvas || !this.program || !this.#target) return;
    this.#context?.draw(this.#target, canvas.width, canvas.height, () =>
      this.#applyFrame(gl, canvas, dt),
    );
  }

  #applyFrame(gl: WebGLRenderingContext, canvas: HTMLCanvasElement, dt: number): void {
    gl.useProgram(this.program);
    const uRes = this.uniform('uRes');
    if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
    const uTime = this.uniform('uTime');
    if (uTime) gl.uniform1f(uTime, this.time);
    const uProgress = this.uniform('uProgress');
    const targetProgress = this.progress ?? -1;
    if (targetProgress < 0) this.#displayProgress = -1;
    else if (this.#displayProgress < 0 || dt === 0 || targetProgress < this.#displayProgress) {
      this.#displayProgress = targetProgress;
    } else {
      this.#displayProgress = damp(this.#displayProgress, targetProgress, 14, dt);
    }
    if (uProgress) gl.uniform1f(uProgress, this.#displayProgress);
    const uState = this.uniform('uState');
    if (uState) gl.uniform1f(uState, AGENT_STATES.indexOf(this.state));
    const uProgressColor = this.uniform('uProgressColor');
    if (uProgressColor) {
      gl.uniform3fv(
        uProgressColor,
        this.cssColorRGB('--orbux-color-progress', this.cssColorRGB('--orbux-color', [1, 1, 1])),
      );
    }
    this.paint(gl, {
      dt,
      elapsed: this.time,
      state: this.state,
      progress: this.progress,
      speed: this.speed,
      activity: this.activity,
    });
  }

  protected frame(info: OrbuxFrameInfo): void {
    this.time += info.dt * info.speed * this.timeScale(info);
    this.#render(info.dt);
  }

  protected renderStatic(): void {
    this.#render(0);
  }

  protected override keepAnimating(state: AgentState): boolean {
    return state === 'idle' || state === 'waiting';
  }

  protected override renderLoopReady(): boolean {
    return this.program != null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#observeResize();
    // Disconnecting let go of the program, so a moved element must ask for it again.
    this.#useProgramWhenNear();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#nearObserver?.disconnect();
    this.#dropProgram();
  }

  #observeResize(): void {
    if (this.#ro || !this.#canvas || typeof ResizeObserver === 'undefined') return;
    this.#ro = new ResizeObserver(() => this.#resize());
    this.#ro.observe(this);
  }

  // --------------------------------------------------------------- utilities

  /** Cached uniform location lookup. */
  protected uniform(name: string): WebGLUniformLocation | null {
    const { gl, program } = this;
    const uniforms = this.#shared?.uniforms;
    if (!gl || !program || !uniforms) return null;
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
    return uniforms.get(name) ?? null;
  }

  /** Read a themed CSS color into normalized RGB (0..1), with a fallback. */
  protected cssColorRGB(
    name: string,
    fallback: [number, number, number],
  ): [number, number, number] {
    if (typeof getComputedStyle === 'undefined') return fallback;
    if (!this.#colorCache.has(name)) {
      this.#colorCache.set(name, parseColor(getComputedStyle(this).getPropertyValue(name)));
    }
    return this.#colorCache.get(name) ?? fallback;
  }

  protected override onThemeChange(): void {
    this.#colorCache.clear();
  }

  protected override onProgressChange(progress: number | null): void {
    this.toggleAttribute('data-determinate', progress != null);
    this.style.setProperty('--_orbux-progress-angle', `${(progress ?? 0) * 360}deg`);
    if (progress == null) this.#displayProgress = -1;
  }

  // --------------------------------------------------------- subclass hooks

  /** Multiplier applied to time advancement (e.g. speed up while streaming). */
  protected timeScale(_info: OrbuxFrameInfo): number {
    return 1;
  }
  /** Upper bound on rendered pixels, for shaders too costly at hero sizes. */
  protected maxPixels(): number {
    return Number.POSITIVE_INFINITY;
  }
  /** Called whenever the GL program becomes ready to use. */
  protected setup(_gl: WebGLRenderingContext, _program: WebGLProgram): void {}
  /** CSS `background:` declaration for the no-WebGL fallback. */
  protected fallbackBackground(): string {
    return 'background:radial-gradient(circle at 35% 30%,var(--orbux-color-2,#a855f7),var(--orbux-color,#6366f1) 70%);';
  }
  /** The fragment shader source. */
  protected abstract fragmentSource(): string;
  /** Set per-frame, state-driven uniforms. `uRes`/`uTime`/`uProgress` are already set. */
  protected abstract paint(gl: WebGLRenderingContext, info: OrbuxFrameInfo): void;
}

/**
 * Parse any CSS color string to normalized RGB using a 1x1 canvas. Alpha is
 * ignored. Returns null when the input is empty or not a color.
 */
export function parseColor(input: string): [number, number, number] | null {
  const value = input.trim();
  if (!value) return null;
  const ctx = colorContext();
  if (!ctx) return null;
  // Canvas silently ignores an invalid fillStyle, so a rejected value is one that
  // leaves two different sentinels untouched.
  ctx.fillStyle = '#000';
  ctx.fillStyle = value;
  if (ctx.fillStyle === '#000000') {
    ctx.fillStyle = '#fff';
    ctx.fillStyle = value;
    if (ctx.fillStyle === '#ffffff') return null;
  }
  // The canvas is shared: clear it or a translucent color blends with the last one.
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return [(d[0] ?? 0) / 255, (d[1] ?? 0) / 255, (d[2] ?? 0) / 255];
}

let sharedColorContext: CanvasRenderingContext2D | null | undefined;

function colorContext(): CanvasRenderingContext2D | null {
  if (sharedColorContext !== undefined) return sharedColorContext;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  sharedColorContext = canvas.getContext('2d');
  return sharedColorContext;
}
