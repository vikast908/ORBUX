import { OrbuxElement, type OrbuxFrameInfo } from './base-element.js';
import { damp } from './motion.js';
import { AGENT_STATES, type AgentState } from './state.js';

const VERT = /* glsl */ `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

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
 * Handles context creation, a full-screen triangle, program compilation,
 * DPR-aware resize, a speed-scaled time accumulator, and a CSS fallback when
 * WebGL is unavailable. Subclasses implement:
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
  #uniforms = new Map<string, WebGLUniformLocation | null>();
  #colorCache = new Map<string, [number, number, number] | null>();
  #displayProgress = -1;
  #buffer: WebGLBuffer | null = null;
  #contextReady = false;

  protected build(): void {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('part', 'canvas');
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.#disposeGlResources(false);
      this.gl = null;
      this.program = null;
      this.#contextReady = false;
      this.#uniforms.clear();
      this.reconcileLoop();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      if (this.#initialiseContext(canvas)) {
        this.#observeResize();
        this.#resize();
        this.renderStatic();
        this.reconcileLoop();
      }
    });
    const gl = (canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: true,
    }) ?? canvas.getContext('experimental-webgl', { alpha: true })) as WebGLRenderingContext | null;

    const program = gl ? createProgram(gl, VERT, this.fragmentSource()) : null;
    if (!gl || !program) {
      this.#buildFallback();
      return;
    }

    this.gl = gl;
    this.program = program;
    this.#canvas = canvas;
    this.#configureContext(gl, program);
    this.#contextReady = true;

    const style = document.createElement('style');
    style.textContent = GL_STYLES;
    this.root.append(style, canvas);

    this.#observeResize();
    this.#resize();
    this.setup(gl, program);
  }

  #buildFallback(): void {
    this.usesRenderLoop = false;
    this.#contextReady = false;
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
    this.root.append(style, div);
  }

  #resize(): void {
    const gl = this.gl;
    const canvas = this.#canvas;
    if (!gl || !canvas) return;
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    // Measure the canvas box rather than the host so the optional `show-label`
    // caption can share the host without distorting the shader's resolution.
    const cssW = canvas.clientWidth || this.clientWidth;
    const cssH = canvas.clientHeight || this.clientHeight;
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    if (this.reducedMotion || this.paused) this.#render(0);
  }

  #render(dt: number): void {
    const gl = this.gl;
    const canvas = this.#canvas;
    if (!gl || !canvas || !this.program) return;
    gl.useProgram(this.program);
    gl.clear(gl.COLOR_BUFFER_BIT);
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
    gl.drawArrays(gl.TRIANGLES, 0, 3);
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
    return this.#contextReady && this.gl != null && this.program != null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#observeResize();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#ro?.disconnect();
    this.#ro = null;
    this.#disposeGlResources(true);
    this.gl = null;
    this.program = null;
    this.#contextReady = false;
    this.#uniforms.clear();
  }

  #observeResize(): void {
    if (this.#ro || !this.#canvas || typeof ResizeObserver === 'undefined') return;
    this.#ro = new ResizeObserver(() => this.#resize());
    this.#ro.observe(this);
  }

  #disposeGlResources(deleteProgram: boolean): void {
    const gl = this.gl;
    if (!gl) {
      this.#buffer = null;
      return;
    }
    if (this.#buffer) {
      gl.deleteBuffer(this.#buffer);
      this.#buffer = null;
    }
    if (deleteProgram && this.program) {
      gl.deleteProgram(this.program);
    }
  }

  // --------------------------------------------------------------- utilities

  /** Cached uniform location lookup. */
  protected uniform(name: string): WebGLUniformLocation | null {
    const gl = this.gl;
    const program = this.program;
    if (!gl || !program) return null;
    if (!this.#uniforms.has(name)) this.#uniforms.set(name, gl.getUniformLocation(program, name));
    return this.#uniforms.get(name) ?? null;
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
  /** Called once after the GL program is linked. */
  protected setup(_gl: WebGLRenderingContext, _program: WebGLProgram): void {}
  /** CSS `background:` declaration for the no-WebGL fallback. */
  protected fallbackBackground(): string {
    return 'background:radial-gradient(circle at 35% 30%,var(--orbux-color-2,#a855f7),var(--orbux-color,#6366f1) 70%);';
  }
  /** The fragment shader source. */
  protected abstract fragmentSource(): string;
  /** Set per-frame, state-driven uniforms. `uRes`/`uTime`/`uProgress` are already set. */
  protected abstract paint(gl: WebGLRenderingContext, info: OrbuxFrameInfo): void;

  #initialiseContext(canvas: HTMLCanvasElement): boolean {
    this.#disposeGlResources(true);
    this.program = null;
    const gl = (canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: true,
    }) ?? canvas.getContext('experimental-webgl', { alpha: true })) as WebGLRenderingContext | null;
    const program = gl ? createProgram(gl, VERT, this.fragmentSource()) : null;
    if (!gl || !program) {
      this.#contextReady = false;
      return false;
    }
    this.gl = gl;
    this.program = program;
    this.#uniforms.clear();
    this.#configureContext(gl, program);
    this.#contextReady = true;
    this.setup(gl, program);
    return true;
  }

  #configureContext(gl: WebGLRenderingContext, program: WebGLProgram): void {
    gl.useProgram(program);
    if (this.#buffer) {
      gl.deleteBuffer(this.#buffer);
      this.#buffer = null;
    }
    const buffer = gl.createBuffer();
    this.#buffer = buffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    // A single fullscreen triangle needs no blending. Writing the fragment's
    // straight (non-premultiplied) alpha directly is what the compositor
    // expects with premultipliedAlpha:false; blending into the transparent
    // clear color premultiplies rgb a second time and rims every soft edge
    // with a dark fringe.
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
  }
}

/** Parse any CSS color string to normalized RGB using a 1x1 canvas. */
export function parseColor(input: string): [number, number, number] | null {
  const value = input.trim();
  if (!value) return null;
  const ctx = colorContext();
  if (!ctx) return null;
  ctx.fillStyle = '#000';
  ctx.fillStyle = value;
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

function createShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[orbux shader]', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext, vert: string, frag: string): WebGLProgram | null {
  const vs = createShader(gl, gl.VERTEX_SHADER, vert);
  const fs = createShader(gl, gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  // Shaders can be deleted after a successful link; detach first for cleanliness.
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[orbux program]', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
}
