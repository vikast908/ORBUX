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

float box(vec2 p, vec2 b, float round0) {
  vec2 d = abs(p) - b + round0;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - round0;
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float jar = box(p - vec2(0.0, -0.16), vec2(0.62, 0.68), 0.24);
  float neck = box(p - vec2(0.0, 0.55), vec2(0.43, 0.13), 0.05);
  float d = min(jar, neck);
  float inside = smoothstep(px, -px, d);
  o = lay(o, mix(uColorA, uColorB, 0.3 + 0.3 * p.y), inside * (0.17 + 0.1 * smoothstep(-0.25, 0.0, d)));
  // a few blades of grass at the bottom
  for (int i = 0; i < 9; i++) {
    float k = float(i), h = hash(vec3(k, 2.0, 2.0));
    float y = clamp((p.y + 0.82) / (0.24 + 0.26 * h), 0.0, 1.0);
    float x = (k - 4.0) * 0.12 + (h - 0.5) * 0.1 + y * y * (0.16 * (h - 0.5) + 0.03 * sin(t + k));
    float w = 0.026 * (1.0 - y) + 0.002;
    o = lay(o, mix(uColorA * 0.45, uColorA, y), smoothstep(w + px, w - px, abs(p.x - x)) * inside * step(p.y, -0.82 + 0.24 + 0.26 * h));
  }
  for (int i = 0; i < 13; i++) {
    float k = float(i), h = hash(vec3(k, 1.0, 3.0)), h2 = hash(vec3(k, 7.0, 3.0));
    vec2 c = vec2(sin(t * (0.5 + 0.4 * h) + k * 2.1) + 0.4 * sin(t * 1.3 + k), cos(t * (0.45 + 0.4 * h2) + k * 1.7) + 0.4 * cos(t * 1.1 + k * 3.0));
    c = c * vec2(0.36, 0.4) + vec2(0.0, -0.12);
    float a = t * 2.0 + k * 0.4833;
    c = mix(c, vec2(cos(a) * 0.42, -0.12 + sin(a) * 0.4 * (0.6 + 0.4 * h)), STREAM);
    c += BREAK * 0.12 * vec2(sin(t * 17.0 + k * 3.0), cos(t * 19.0 + k * 5.0));
    c = clamp(c, vec2(-0.52, -0.7), vec2(0.52, 0.42));
    float glow = pow(0.5 + 0.5 * sin(t * (1.6 + h) + k * 2.4), 2.5);
    glow = mix(glow, pow(0.5 + 0.5 * sin(t * 1.1 + h * 6.0), 5.0) * 0.9, WAIT);
    glow = mix(glow, 0.12 + step(abs(mod(k, 4.0) - mod(floor(t * 1.8), 4.0)), 0.5), TOOL);
    glow = mix(glow, 0.55 + 0.45 * step(0.5, fract(t * 6.0 + h)), BREAK);
    glow = mix(glow, 1.0, CALM * (1.0 - DULL)) * (1.0 - 0.85 * DULL);
    float r0 = length(p - c);
    o = lay(o, uColorB, exp(-r0 * 9.5) * glow * 0.85 * inside);
    o = lay(o, mix(uColorB, vec3(1.0), 0.7), smoothstep(0.034 + px, 0.012, r0) * max(glow, 0.12) * inside);
  }
  // the glass wall, a long highlight, and the lid
  o = lay(o, mix(uColorB, vec3(1.0), 0.35), smoothstep(0.026 + px, 0.0, abs(d + 0.012)) * 0.72);
  float shine = smoothstep(0.045, 0.02, abs(p.x + 0.45 - 0.05 * p.y)) * smoothstep(-0.62, -0.4, p.y) * smoothstep(0.32, 0.1, p.y);
  o = lay(o, vec3(1.0), shine * 0.45 * (1.0 - 0.6 * DULL));
  float lid = box(p - vec2(0.0, 0.73), vec2(0.49, 0.105), 0.035);
  float ridge = 0.5 + 0.5 * cos(p.x * 62.0);
  vec3 metal = mix(uColorA * 0.55, mix(uColorA, uColorB, 0.75), smoothstep(0.5, -0.45, p.x) * 0.7 + 0.22 * ridge);
  o = lay(o, metal, smoothstep(px, -px, lid));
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
    a: [0.361, 0.478, 0.424],
    b: [0.875, 0.91, 0.706],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.31, 0.561, 0.29],
    b: [1, 0.949, 0.478],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.086, 0.541, 0.541],
    b: [0.725, 1, 0.753],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.722, 0.416, 0.11],
    b: [1, 0.886, 0.353],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.353, 0.471, 0.596],
    b: [0.89, 0.941, 0.722],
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
 * Firefly Jar: fireflies drifting in a glass jar.
 * They blink slowly while waiting and glow together when the work is done.
 */
export class OrbuxFireflyJar extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color-2,#fff08a) 0 14%,transparent 30%) 0 0/34% 30%;border:2px solid var(--orbux-color,#5a8a4a);border-radius:22%;box-sizing:border-box;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 0.8;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-firefly-jar')) {
  customElements.define('orbux-firefly-jar', OrbuxFireflyJar);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-firefly-jar': OrbuxFireflyJar;
  }
}
