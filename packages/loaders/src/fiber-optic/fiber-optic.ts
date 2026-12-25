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
  vec2 q = p - vec2(0.0, -0.9);
  float rho = length(q), a = atan(q.x, q.y);
  for (int i = 0; i < 34; i++) {
    float k = float(i), h = hash(vec3(k, 1.0, 3.0)), h2 = hash(vec3(k, 5.0, 1.0));
    float lean = (k / 33.0 * 2.0 - 1.0) * 1.02 + (h - 0.5) * 0.1;
    // long in the middle, short at the sides, so the tips trace a ball
    float reach = (1.78 * cos(lean * 0.98)) * (0.72 + 0.28 * h2);
    reach *= 1.0 - BREAK * 0.55 * step(0.45, h);
    float s = rho / max(reach, 0.1);
    float sway = 0.07 * sin(t * 1.1 + k * 0.9) + 0.035 * sin(t * 1.9 + h * 9.0);
    float at = lean * (0.42 + 0.58 * min(s, 1.0)) + (sway * (1.0 - CALM) + 0.16 * lean * h) * s * s;
    float d = abs(a - at) * rho;
    float inside = smoothstep(reach + px, reach - px, rho);
    float w = 0.0055 + px * 0.35;
    float line = smoothstep(w + px, w - px * 0.5, d) * inside;
    float group = mod(k, 5.0);
    float called = mix(1.0, 0.18 + step(abs(group - mod(floor(t * 1.8), 5.0)), 0.5), TOOL);
    float lit = (0.24 + 0.3 * s) * called * (1.0 - 0.55 * WAIT);
    vec3 tint = mix(uColorA, uColorB, 0.15 + 0.7 * s * h2 + 0.25 * h);
    o = lay(o, tint, line * lit * 1.5);
    float run = fract(t * (0.5 + 0.5 * h) + h2 * 3.0);
    float gap = s - run * 1.15;
    float pulse = exp(-gap * gap * mix(170.0, 90.0, STREAM)) * (ENERGY + 0.25) * (1.0 - WAIT) * (1.0 - CALM);
    o = lay(o, mix(uColorB, vec3(1.0), 0.6), pulse * smoothstep(w * 2.2 + px, 0.0, d) * inside);
    float ta = lean + sway * (1.0 - CALM) + 0.16 * lean * h;
    vec2 tip = vec2(sin(ta), cos(ta)) * reach;
    float td = length(q - tip);
    float on = mix(0.3 + 0.7 * smoothstep(0.75, 1.0, run), 1.0, CALM) * called;
    on = mix(on, 0.35 + 0.3 * sin(t * 1.6 + k), WAIT) * (1.0 - 0.6 * BREAK * step(0.5, fract(h * 5.0 + floor(t * 8.0) * 0.37)));
    o = lay(o, uColorB, exp(-td * 24.0) * on * 0.85);
    o = lay(o, mix(uColorB, vec3(1.0), 0.75 * (1.0 - DULL)), smoothstep(0.021 + px, 0.021 - px, td) * on);
  }
  float base = smoothstep(px, -px, max(abs(p.x) - 0.075 + (p.y + 0.8) * 0.12, abs(p.y + 0.86) - 0.08));
  o = lay(o, mix(uColorA * 0.5, uColorB * 0.8, smoothstep(0.08, -0.06, p.x)), base);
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
    a: [0.31, 0.349, 0.627],
    b: [0.647, 0.69, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.318, 0.251, 0.933],
    b: [0.498, 0.831, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.027, 0.494, 0.839],
    b: [0.322, 0.969, 0.812],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.82, 0.282, 0.047],
    b: [1, 0.796, 0.271],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.357, 0.463, 0.659],
    b: [0.769, 0.839, 0.957],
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
 * Fiber Optic: a spray of fibers with light travelling to their tips.
 * Groups light up for tool calls, and every tip shines when the work is done.
 */
export class OrbuxFiberOptic extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-conic-gradient(from 300deg at 50% 92%,var(--orbux-color,#4a45f0) 0 2deg,transparent 3deg 7deg);mask:radial-gradient(circle,#000 60%,transparent 66%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 0.9;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-fiber-optic')) {
  customElements.define('orbux-fiber-optic', OrbuxFiberOptic);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fiber-optic': OrbuxFiberOptic;
  }
}
