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
#define DONE (smoothstep(0.4, 1.0, uPose.x) * (1.0 - uPose.w))


// Solid inside a shape, with a one-pixel soft edge.
float fill(float d) {
  float e = 2.5 / min(uRes.x, uRes.y);
  return smoothstep(e, -e, d);
}

// A line of half-width w along the zero of d.
float line(float d, float w) { return fill(abs(d) - w); }

// A small sphere lit from the top left.
vec4 ball(vec4 o, vec2 q, float rad, vec3 dark, vec3 light) {
  float d = length(q) / rad, z = sqrt(max(0.0, 1.0 - d * d));
  float l = clamp(dot(vec3(q / rad, z), vec3(-0.46, 0.62, 0.63)), 0.0, 1.0);
  vec3 c = mix(dark, light, l) + pow(l, 18.0) * 0.5 * (1.0 - 0.7 * DULL);
  return lay(o, c, fill(length(q) - rad));
}

// A clear shell in front of everything: a tinted rim and one window reflection.
vec4 glass(vec4 o, vec2 p, float px) {
  float r = length(p), body = smoothstep(1.0 + px, 1.0 - px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.45 * p.y), (pow(1.0 - z, 2.6) * 0.75 + 0.04) * body);
  vec2 k = (p - vec2(-0.45, 0.53)) * rot(-0.72);
  float shine = smoothstep(0.22, 0.14, abs(k.x)) * smoothstep(0.09, 0.04, abs(k.y + k.x * k.x * 1.1));
  return lay(o, vec3(1.0), shine * 0.5 * body * (1.0 - 0.6 * DULL));
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = fill(r - 0.98);
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.25 * p.y), body * 0.26);
  float speck = noise(vec3(p * 30.0, 2.0));
  o = lay(o, uColorA, smoothstep(0.72, 0.8, speck) * 0.16 * body);
  for (int i = 0; i < 8; i++) {
    float k = float(i), h = hash(vec3(k, 1.0, 9.0)), h2 = hash(vec3(k, 4.0, 9.0));
    float a = k * 0.8975979 + 0.3;
    vec2 c = i == 7 ? vec2(0.0) : vec2(cos(a), sin(a)) * 0.58;
    c += 0.09 * vec2(sin(t * 0.7 + h * 9.0), cos(t * 0.6 + h2 * 9.0)) * (1.0 - DONE) * (1.0 - 0.6 * WAIT);
    c += STREAM * 0.07 * vec2(sin(t * 2.6 + k), cos(t * 2.2 + k * 2.0));
    // divide, hold as two, then drift back under the next cell
    float cyc = fract(t * (0.16 + 0.1 * h) + h2);
    float split = smoothstep(0.1, 0.5, cyc) * smoothstep(1.0, 0.86, cyc) * (0.4 + ENERGY);
    float called = TOOL * step(abs(mod(floor(t * 1.3) * 3.0, 8.0) - k), 0.5);
    split = mix(split, called * smoothstep(0.0, 0.7, fract(t * 1.3)), TOOL);
    split *= (1.0 - WAIT) * (1.0 - DONE) * (1.0 - BREAK);
    float dir = h * 6.28 + 0.2 * t;
    vec2 q = (p - c) * rot(dir);
    float size = 0.205 + 0.035 * h2;
    size *= 1.0 - 0.18 * split;
    float gap = split * 0.115;
    float wob = 0.007 * sin(atan(q.y, q.x) * 3.0 + t * 1.6 + k) + 0.004 * sin(atan(q.y, q.x) * 7.0 - t + k * 2.0);
    float d1 = length(q - vec2(gap, 0.0)) - size, d2 = length(q + vec2(gap, 0.0)) - size;
    float m = clamp(0.5 + 0.5 * (d2 - d1) / 0.06, 0.0, 1.0);
    float d = mix(d2, d1, m) - 0.06 * m * (1.0 - m) + wob + BREAK * 0.05 * (noise(vec3(q * 16.0, k)) - 0.3);
    vec3 skin = mix(uColorB, vec3(1.0), 0.2 + 0.5 * called);
    o.rgb *= 1.0 - 0.3 * smoothstep(0.05, 0.0, d) * step(0.0, d) * body;
    o = lay(o, mix(mix(uColorA, uColorB, 0.62), uColorA * 0.25, BREAK * 0.65), fill(d) * body * 0.72);
    float grain = noise(vec3(q * 26.0, k));
    o = lay(o, mix(uColorA, uColorB, 0.2), smoothstep(0.62, 0.8, grain) * fill(d + 0.03) * 0.55 * body);
    o = lay(o, skin, (line(d + 0.012, 0.013) + smoothstep(-0.07, 0.0, d) * fill(d) * 0.35) * body);
    for (int j = 0; j < 2; j++) {
      vec2 n = q - vec2((float(j) * 2.0 - 1.0) * max(gap, 0.0001), 0.0) - vec2(0.02, 0.015);
      o = ball(o, n, 0.066 * (1.0 - 0.2 * split) * (1.0 - 0.3 * BREAK), uColorA * mix(0.55, 0.1, BREAK), mix(uColorA, uColorB, mix(0.45, 0.1, BREAK)));
    }
  }
  o.a *= body;
  // the dish wall: two clear rings
  o = lay(o, mix(uColorB, vec3(1.0), 0.4), (line(r - 0.965, 0.014) + line(r - 0.9, 0.006) * 0.6) * 0.85);
  o = glass(o, p, px);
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
    a: [0.361, 0.416, 0.58],
    b: [0.765, 0.816, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.478, 0.208, 0.784],
    b: [1, 0.714, 0.902],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.525, 0.659],
    b: [0.627, 1, 0.894],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.753, 0.345, 0.059],
    b: [1, 0.878, 0.549],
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
 * Petri Dish: living cells that drift and divide with each step.
 * They turn dark on error and settle into an even colony when done.
 */
export class OrbuxPetriDish extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color,#1f9a6a) 0 12%,var(--orbux-color-2,#b8ffd0) 14% 34%,transparent 38%) 0 0/34% 34%;border:3px solid var(--orbux-color-2,#b8ffd0);border-radius:50%;box-sizing:border-box;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.3 + (this.#now[6] ?? 0) * 0.7;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-petri-dish')) {
  customElements.define('orbux-petri-dish', OrbuxPetriDish);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-petri-dish': OrbuxPetriDish;
  }
}
