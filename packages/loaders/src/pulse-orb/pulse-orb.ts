import { type AgentState, clamp, lerp, OrbuxElement, type OrbuxFrameInfo } from '@orbux/core';

/**
 * Pulse Orb — a glowing, fluid, GPU-rendered orb. The signature OrbUX visual.
 *
 * Self-contained raw WebGL (no third-party library): a single full-screen quad
 * driven by a domain-warped fbm noise shader. State controls color, energy and
 * spin; `progress` (0..1) draws an optional ring. Falls back to an animated CSS
 * gradient if WebGL is unavailable.
 */

const VERT = /* glsl */ `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
precision highp float;
uniform vec2  uRes;
uniform float uTime;
uniform vec3  uColorA;
uniform vec3  uColorB;
uniform float uActivity;   // 0..1 — how energetic the surface is
uniform float uSpin;       // rotation speed
uniform float uProgress;   // 0..1, or < 0 to hide the ring

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
  return v;
}

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float r = length(uv);
  float t = uTime;

  // domain-warped noise for a fluid surface
  vec2 q = uv * rot(t * uSpin);
  float warp = fbm(q * 1.5 + t * 0.2);
  float n = fbm(q * 2.5 + vec2(t * 0.6, -t * 0.4) + warp * (0.6 + uActivity));

  float edge = 0.86;
  float body = smoothstep(edge, edge - 0.30, r);
  float glow = smoothstep(1.30, 0.0, r) * (0.35 + 0.35 * uActivity);

  float shade = 0.5 + 0.55 * n + 0.25 * uActivity * sin(t * 3.0 + n * 6.2831);
  vec3 col = mix(uColorA, uColorB, clamp(shade, 0.0, 1.0));

  // bright rim
  float rim = smoothstep(edge, edge - 0.04, r) - smoothstep(edge - 0.04, edge - 0.22, r);
  col += rim * 0.45;

  // optional progress ring
  if (uProgress >= 0.0) {
    float ang = atan(uv.y, uv.x);
    float a01 = (ang + 3.14159265) / 6.2831853;
    float ring = smoothstep(0.025, 0.0, abs(r - 0.95));
    float fill = step(a01, uProgress);
    col = mix(col, vec3(1.0), ring * fill * 0.9);
  }

  vec3 outCol = col * body + mix(uColorA, uColorB, 0.5) * glow;
  float alpha = max(body, glow);
  gl_FragColor = vec4(outCol, alpha);
}
`;

interface Visual {
  activity: number;
  spin: number;
  colorA: [number, number, number];
  colorB: [number, number, number];
}

const STATE_VISUALS: Record<AgentState, Visual> = {
  idle: { activity: 0.15, spin: 0.05, colorA: [0.2, 0.28, 0.45], colorB: [0.36, 0.46, 0.72] },
  thinking: { activity: 0.5, spin: 0.15, colorA: [0.39, 0.4, 0.95], colorB: [0.66, 0.33, 0.97] },
  streaming: { activity: 0.95, spin: 0.28, colorA: [0.32, 0.6, 0.98], colorB: [0.55, 0.9, 1.0] },
  'tool-calling': { activity: 0.75, spin: 0.42, colorA: [0.06, 0.7, 0.6], colorB: [0.2, 0.9, 0.75] },
  waiting: { activity: 0.2, spin: 0.06, colorA: [0.3, 0.34, 0.5], colorB: [0.5, 0.52, 0.72] },
  done: { activity: 0.25, spin: 0.1, colorA: [0.13, 0.7, 0.4], colorB: [0.4, 0.9, 0.55] },
  error: { activity: 0.55, spin: 0.02, colorA: [0.85, 0.2, 0.25], colorB: [0.95, 0.5, 0.32] },
};

/** Parse any CSS color string to normalized RGB using a 1x1 canvas. */
function parseColor(input: string): [number, number, number] | null {
  const value = input.trim();
  if (!value) return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#000';
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return [(d[0] ?? 0) / 255, (d[1] ?? 0) / 255, (d[2] ?? 0) / 255];
}

const FALLBACK_STYLES = /* css */ `
:host { inline-size: var(--orbux-size, 120px); block-size: var(--orbux-size, 120px); }
.fallback {
  inline-size: 100%; block-size: 100%; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%,
    var(--orbux-color-2, #a855f7), var(--orbux-color, #6366f1) 70%);
  animation: orbux-orb-breathe calc(2.6s * var(--orbux-speed-scale)) ease-in-out infinite;
  filter: drop-shadow(0 0 12px var(--orbux-color, #6366f1));
}
@keyframes orbux-orb-breathe {
  0%, 100% { transform: scale(0.92); opacity: 0.85; }
  50%      { transform: scale(1.0);  opacity: 1;    }
}
:host([data-paused="true"]) .fallback,
:host([data-reduced-motion="true"]) .fallback { animation: none; }
`;

const GL_STYLES = /* css */ `
:host { inline-size: var(--orbux-size, 120px); block-size: var(--orbux-size, 120px); }
canvas { display: block; inline-size: 100%; block-size: 100%; }
`;

export class OrbuxPulseOrb extends OrbuxElement {
  protected override usesRenderLoop = true;

  #canvas: HTMLCanvasElement | null = null;
  #gl: WebGLRenderingContext | null = null;
  #program: WebGLProgram | null = null;
  #uniforms: Record<string, WebGLUniformLocation | null> = {};
  #ro: ResizeObserver | null = null;
  #time = 0;

  #cur: Visual = {
    activity: 0.5,
    spin: 0.15,
    colorA: [0.39, 0.4, 0.95],
    colorB: [0.66, 0.33, 0.97],
  };
  #target: Visual = {
    activity: 0.5,
    spin: 0.15,
    colorA: [0.39, 0.4, 0.95],
    colorB: [0.66, 0.33, 0.97],
  };

  protected build(): void {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true }) ??
      canvas.getContext('experimental-webgl', { alpha: true })) as WebGLRenderingContext | null;

    if (!gl || !this.#initGL(gl)) {
      this.#buildFallback();
      return;
    }

    this.#canvas = canvas;
    this.#gl = gl;

    const style = document.createElement('style');
    style.textContent = GL_STYLES;
    this.root.append(style, canvas);

    this.#ro = new ResizeObserver(() => this.#resize());
    this.#ro.observe(this);
    this.#resize();
    this.#setTarget(this.state);
    // start at target so the first frame isn't a lerp from defaults
    this.#cur = structuredCloneVisual(this.#target);
  }

  #buildFallback(): void {
    // WebGL unavailable — degrade to an animated CSS gradient orb.
    this.usesRenderLoop = false;
    const style = document.createElement('style');
    style.textContent = FALLBACK_STYLES;
    const div = document.createElement('div');
    div.className = 'fallback';
    div.setAttribute('part', 'fallback');
    this.root.append(style, div);
  }

  #initGL(gl: WebGLRenderingContext): boolean {
    const program = createProgram(gl, VERT, FRAG);
    if (!program) return false;
    this.#program = program;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    // two triangles covering clip space
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    for (const name of ['uRes', 'uTime', 'uColorA', 'uColorB', 'uActivity', 'uSpin', 'uProgress']) {
      this.#uniforms[name] = gl.getUniformLocation(program, name);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    return true;
  }

  #resize(): void {
    const gl = this.#gl;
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
    if (this.reducedMotion || this.paused) this.#draw();
  }

  #readColorOverride(prop: string): [number, number, number] | null {
    if (typeof getComputedStyle === 'undefined') return null;
    return parseColor(getComputedStyle(this).getPropertyValue(prop));
  }

  #setTarget(state: AgentState): void {
    const v = STATE_VISUALS[state];
    this.#target.activity = v.activity;
    this.#target.spin = v.spin;
    let a: [number, number, number] = [...v.colorA];
    let b: [number, number, number] = [...v.colorB];
    // Let CSS theming override color, but keep semantic done/error colors.
    if (state !== 'done' && state !== 'error') {
      a = this.#readColorOverride('--orbux-color') ?? a;
      b = this.#readColorOverride('--orbux-color-2') ?? b;
    }
    this.#target.colorA = a;
    this.#target.colorB = b;
  }

  protected override onStateChange(next: AgentState): void {
    this.#setTarget(next);
  }

  protected override keepAnimating(): boolean {
    // The orb stays gently alive in every state (it looks broken frozen),
    // except when reduced-motion / paused / offscreen (handled by the base).
    return true;
  }

  protected override frame(info: OrbuxFrameInfo): void {
    // ease current visual toward the target
    const k = clamp(info.dt * 4, 0, 1);
    this.#cur.activity = lerp(this.#cur.activity, this.#target.activity, k);
    this.#cur.spin = lerp(this.#cur.spin, this.#target.spin, k);
    for (let i = 0; i < 3; i++) {
      this.#cur.colorA[i] = lerp(this.#cur.colorA[i] ?? 0, this.#target.colorA[i] ?? 0, k);
      this.#cur.colorB[i] = lerp(this.#cur.colorB[i] ?? 0, this.#target.colorB[i] ?? 0, k);
    }
    // advance time faster when more energetic
    this.#time += info.dt * info.speed * (0.5 + this.#cur.activity);
    this.#draw();
  }

  protected override renderStatic(): void {
    this.#draw();
  }

  #draw(): void {
    const gl = this.#gl;
    const canvas = this.#canvas;
    if (!gl || !canvas || !this.#program) return;
    gl.useProgram(this.#program);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(this.#uniforms.uRes ?? null, canvas.width, canvas.height);
    gl.uniform1f(this.#uniforms.uTime ?? null, this.#time);
    gl.uniform3fv(this.#uniforms.uColorA ?? null, this.#cur.colorA);
    gl.uniform3fv(this.#uniforms.uColorB ?? null, this.#cur.colorB);
    gl.uniform1f(this.#uniforms.uActivity ?? null, this.#cur.activity);
    gl.uniform1f(this.#uniforms.uSpin ?? null, this.#cur.spin);
    gl.uniform1f(this.#uniforms.uProgress ?? null, this.progress == null ? -1 : this.progress);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#ro?.disconnect();
    this.#ro = null;
  }
}

function structuredCloneVisual(v: Visual): Visual {
  return {
    activity: v.activity,
    spin: v.spin,
    colorA: [...v.colorA],
    colorB: [...v.colorB],
  };
}

function createShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[orbux-pulse-orb] shader error:', gl.getShaderInfoLog(shader));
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
    console.warn('[orbux-pulse-orb] link error:', gl.getProgramInfoLog(program));
    return null;
  }
  return program;
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-pulse-orb')) {
  customElements.define('orbux-pulse-orb', OrbuxPulseOrb);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-orb': OrbuxPulseOrb;
  }
}
