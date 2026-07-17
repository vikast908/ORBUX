import { OrbuxElement, type OrbuxFrameInfo } from './base-element.js';

const VERT = /* glsl */ `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const GL_STYLES = /* css */ `
:host { inline-size: var(--orbux-size, 140px); block-size: var(--orbux-size, 140px); }
canvas { display: block; inline-size: 100%; block-size: 100%; }
`;

/**
 * Base class for full-screen fragment-shader (WebGL) loaders.
 *
 * Handles context creation, a full-screen triangle, program compilation,
 * DPR-aware resize, a speed-scaled time accumulator, and a CSS fallback when
 * WebGL is unavailable. Subclasses implement:
 *  - {@link ShaderElement.fragmentSource} — the fragment shader
 *  - {@link ShaderElement.paint} — set per-frame uniforms (state-driven)
 *
 * The base automatically sets these uniforms if the shader declares them:
 *  - `uniform vec2  uRes;`      canvas resolution (device px)
 *  - `uniform float uTime;`     speed-scaled seconds
 *  - `uniform float uProgress;` 0..1, or -1 when unset
 *
 * Shaders should output premultiplied-alpha-friendly `gl_FragColor` and may use
 * transparency for a soft edge / glow.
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

  protected build(): void {
    const canvas = document.createElement('canvas');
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

    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    const style = document.createElement('style');
    style.textContent = GL_STYLES;
    this.root.append(style, canvas);

    this.#observeResize();
    this.#resize();
    this.setup(gl, program);
  }

  #buildFallback(): void {
    this.usesRenderLoop = false;
    const style = document.createElement('style');
    style.textContent = `:host{inline-size:var(--orbux-size,140px);block-size:var(--orbux-size,140px);}
.fallback{inline-size:100%;block-size:100%;border-radius:50%;${this.fallbackBackground()}
animation:orbux-fb calc(2.6s * var(--orbux-speed-scale)) ease-in-out infinite;}
@keyframes orbux-fb{0%,100%{transform:scale(.92);opacity:.85}50%{transform:scale(1);opacity:1}}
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
    const w = Math.max(1, Math.round(this.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.clientHeight * dpr));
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
    if (uProgress) gl.uniform1f(uProgress, this.progress == null ? -1 : this.progress);
    this.paint(gl, {
      dt,
      elapsed: this.time,
      state: this.state,
      progress: this.progress,
      speed: this.speed,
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
    if (this.#ro || !this.#canvas || typeof ResizeObserver === 'undefined') return;
    this.#ro = new ResizeObserver(() => this.#resize());
    this.#ro.observe(this);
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

  // --------------------------------------------------------- subclass hooks

  /** The orb should stay alive in every state (frozen looks broken). */
  protected keepAnimating(): boolean {
    return true;
  }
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
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[orbux program]', gl.getProgramInfoLog(program));
    return null;
  }
  return program;
}
