import {
  type AgentState,
  lerp,
  type OrbuxFrameInfo,
  ShaderElement,
  TERMINAL_STATES,
} from '@vikast908/core';

const FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uColorA;  // body
uniform vec3 uColorB;  // light
uniform vec4 uMove;    // energy, stream, tools, hollow
uniform vec4 uPose;    // calm, fracture, breath, dull
uniform float uProgress;  // 0..1, or < 0 to hide the ring
uniform vec3 uProgressColor;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

#define ENERGY uMove.x
#define STREAM uMove.y
#define TOOL uMove.z
#define WAIT uMove.w
#define CALM uPose.x
#define BREAK uPose.y
#define DULL uPose.w

// Paint a colour over what is already there, keeping straight alpha.
vec4 lay(vec4 under, vec3 c, float a) {
  a = clamp(a, 0.0, 1.0);
  float sum = a + under.a * (1.0 - a);
  return vec4((c * a + under.rgb * under.a * (1.0 - a)) / max(sum, 1e-4), sum);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  p *= 0.86;
  vec2 q = p - vec2(0.0, -0.36);
  float lively = (0.25 + ENERGY + 0.7 * BREAK) * (1.0 - 0.75 * WAIT) * (1.0 - 0.8 * CALM);
  float up = clamp(q.y / 1.15, 0.0, 1.0);
  float flick = noise(vec3(q.y * 2.4 - t * 3.4, t * 0.9, 1.0)) - 0.5;
  float fine = noise(vec3(q.y * 6.0 - t * 6.5, 3.0, t)) - 0.5;
  float height = (0.92 + 0.12 * sin(t * 2.7) * lively + 0.18 * STREAM - 0.16 * WAIT) * (1.0 - 0.5 * BREAK * step(0.4, noise(vec3(t * 6.0, 1.0, 1.0))));
  height *= 1.0 - DULL;
  float x = q.x - (flick * 0.6 + fine * 0.22) * up * lively - 0.05 * sin(t * 1.2) * up;
  float s = clamp((q.y + 0.05) / max(height, 0.02), 0.0, 1.0);
  float w = 0.27 * pow(max(sin(pow(s, 0.62) * 3.14159265), 0.0), 0.85) * (1.0 - 0.35 * s) + 0.0001;
  float edge = abs(x) / max(w, 0.01);
  float flame = smoothstep(1.0, 0.72, edge) * step(-0.05, q.y) * smoothstep(1.0, 0.94, s) * (1.0 - DULL);
  // the halo it throws on the air
  float glow = exp(-length((p - vec2(0.0, 0.02)) * vec2(1.25, 0.95)) * 3.1) * smoothstep(0.86, 0.3, length(p));
  o = lay(o, mix(uColorA, uColorB, 0.35), glow * (0.5 + 0.12 * flick * lively) * (1.0 - DULL));
  // wax, brighter where the flame shines through it
  vec2 wax = vec2(abs(p.x), p.y + 0.72);
  float melt = -0.46 + 0.05 * p.x * p.x * 8.0 + 0.012 * sin(p.x * 30.0);
  float stub = smoothstep(px, -px, wax.x - 0.27) * smoothstep(px, -px, p.y - melt) * smoothstep(-px, px, p.y + 0.8 + 0.05 * sqrt(max(0.0, 1.0 - p.x * p.x / 0.073)) + 0.03);
  float drip = smoothstep(0.05 + px, 0.05 - px, length(vec2(p.x - 0.19, max(abs(p.y + 0.56) - 0.12, 0.0))));
  vec3 cream = mix(mix(uColorA, vec3(1.0), 0.35), mix(uColorB, vec3(1.0), 0.45), exp(-(melt - p.y) * 4.5) * (1.0 - DULL));
  cream *= 0.62 + 0.42 * sqrt(max(0.0, 1.0 - pow(p.x / 0.28, 2.0))) - 0.12 * p.x;
  o = lay(o, cream, max(stub, drip * step(p.y, melt + 0.02)));
  o = lay(o, vec3(0.12, 0.08, 0.08), smoothstep(0.014 + px, 0.008, abs(q.x - 0.02 * q.y)) * step(-0.12, q.y) * step(q.y, 0.1));
  // flame: a clear blue foot, a hot heart and a coloured skin
  vec3 c = mix(uColorA, uColorB, smoothstep(1.0, 0.35, edge) * (1.0 - 0.45 * s));
  c = mix(c, vec3(1.0, 0.99, 0.94), smoothstep(0.75, 0.05, edge + abs(s - 0.4) * 0.9));
  c = mix(c, vec3(0.25, 0.42, 1.0), smoothstep(0.2, 0.0, s) * 0.7 * (1.0 - CALM * 0.6));
  o = lay(o, c, flame * mix(0.62, 0.97, smoothstep(0.02, 0.24, s)));
  for (int i = 0; i < 8; i++) {
    float k = float(i), h = hash(vec3(k, 4.0, 1.0)), age = fract(t * (0.35 + 0.25 * h) + h * 5.0);
    vec2 at = vec2((h - 0.5) * 0.5 + 0.14 * sin(age * 8.0 + k), 0.15 + age * 0.85);
    float spark = smoothstep(0.02 + px, 0.0, length(p - at)) * (1.0 - age) * max(TOOL, max(STREAM * 0.6, BREAK * 0.7));
    o = lay(o, mix(uColorB, vec3(1.0), 0.4), spark * 1.4);
  }
  // cancelled: only smoke
  float rise = p.y + 0.3;
  float sway = 0.16 * sin(rise * 5.0 - t * 1.5) * rise + 0.06 * sin(rise * 11.0) * rise;
  float smoke = smoothstep(0.05 + 0.13 * rise, 0.0, abs(p.x - sway)) * step(0.0, rise) * smoothstep(1.2, 0.3, rise);
  o = lay(o, mix(uColorA, uColorB, 0.7), smoke * DULL * 0.7 * (0.6 + 0.4 * noise(vec3(p * 6.0, 1.0))));
  o.a *= 1.0 - smoothstep(0.93, 1.0, length(uv));
  vec3 outCol = clamp(o.rgb, 0.0, 1.0);
  float alpha = o.a;
  if (uProgress >= 0.0) {
    float turn = mod(atan(uv.x, uv.y) + 6.2831853, 6.2831853) / 6.2831853;
    float ring = smoothstep(0.036, 0.02, abs(length(uv) - 0.95));
    float fill = ring * step(turn, uProgress);
    outCol = mix(outCol, uProgressColor, max(fill, ring * (1.0 - alpha)));
    alpha = max(alpha, max(fill, ring * 0.2));
  }
  gl_FragColor = vec4(outCol, alpha);
}
`;

type RGB = [number, number, number];
type Vec4 = [number, number, number, number];

/** How a state looks. The gesture carries the meaning; color only supports it. */
interface Look {
  a: RGB;
  b: RGB;
  /** energy, stream, tools, hollow */
  move: Vec4;
  /** calm, fracture, breath, dull */
  pose: Vec4;
}

const LOOKS: Record<AgentState, Look> = {
  idle: {
    a: [0.659, 0.408, 0.235],
    b: [1, 0.863, 0.627],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.941, 0.337, 0.102],
    b: [1, 0.831, 0.361],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.086, 0.451, 0.902],
    b: [0.525, 0.957, 1],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.878, 0.208, 0.039],
    b: [1, 0.753, 0.18],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.424, 0.498, 0.69],
    b: [1, 0.89, 0.706],
    move: [0.18, 0, 0, 1],
    pose: [0, 0, 0.6, 0],
  },
  done: {
    a: [0.071, 0.584, 0.353],
    b: [0.576, 0.953, 0.651],
    move: [0.3, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.769, 0.102, 0.173],
    b: [1, 0.541, 0.369],
    move: [0.8, 0, 0, 0],
    pose: [0, 1, 0, 0],
  },
  cancelled: {
    a: [0.4, 0.408, 0.447],
    b: [0.671, 0.678, 0.714],
    move: [0.05, 0, 0, 0],
    pose: [0.7, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Candle: one flame on a stub of wax.
 * It is steady while waiting, flickers while working, and turns to smoke when cancelled.
 */
export class OrbuxCandle extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(ellipse 34% 58% at 50% 42%,#fff,var(--orbux-color-2,#ffd36b) 40%,var(--orbux-color,#f0671a) 74%,transparent 78%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.4 + (this.#now[6] ?? 0) * 0.9;
  }

  protected paint(gl: WebGLRenderingContext, info: OrbuxFrameInfo): void {
    const { state } = info;
    const look = LOOKS[state];
    const semantic = state === 'done' || state === 'error';
    const a = semantic
      ? this.cssColorRGB(state === 'done' ? '--orbux-color-success' : '--orbux-color-error', look.a)
      : this.cssColorRGB('--orbux-color', look.a);
    const b = semantic ? look.b : this.cssColorRGB('--orbux-color-2', look.b);
    const target = flatten({ ...look, a, b });
    // Terminal states settle after 240ms, so they must arrive before the loop stops.
    const rate = TERMINAL_STATES.has(state) ? 18 : 4;
    const k = info.dt === 0 ? 1 : 1 - Math.exp(-rate * info.dt);
    this.#now = this.#now.map((value, i) => lerp(value, target[i] ?? value, k));

    const now = this.#now;
    gl.uniform3fv(this.uniform('uColorA'), now.slice(0, 3));
    gl.uniform3fv(this.uniform('uColorB'), now.slice(3, 6));
    // pulse() adds a short burst of energy on top of the state's own level.
    const energy = (now[6] ?? 0) + info.activity * 0.35;
    gl.uniform4fv(this.uniform('uMove'), [energy, ...now.slice(7, 10)]);
    gl.uniform4fv(this.uniform('uPose'), now.slice(10, 14));
    // Default the ring to the state's own mid tone: white would vanish on a light page.
    const mid = a.map((value, i) => (value + (b[i] ?? 0)) / 2) as RGB;
    gl.uniform3fv(this.uniform('uProgressColor'), this.cssColorRGB('--orbux-color-progress', mid));
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-candle')) {
  customElements.define('orbux-candle', OrbuxCandle);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-candle': OrbuxCandle;
  }
}
