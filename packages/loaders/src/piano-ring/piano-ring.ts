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

// Polished metal: x runs from -1 to 1 across a rounded surface.
vec3 metal(float x) {
  float s = 0.5 + 0.5 * cos((x + 0.38) * 3.3);
  vec3 c = mix(uColorA * 0.38, mix(uColorA, uColorB, 0.85), s * s);
  return mix(c, vec3(1.0), smoothstep(0.9, 1.0, s) * 0.45 * (1.0 - DULL));
}

// How far a key is down: 0 to 1.
float press0(float id, float t) {
  float h = hash(vec3(id, 4.0, 1.0));
  float slot = t * (1.1 + 0.5 * h) + h * 9.0;
  float tap = step(0.62, hash(vec3(id, floor(slot), 2.0))) * smoothstep(0.0, 0.08, fract(slot)) * exp(-fract(slot) * 2.6);
  float v = tap * (0.25 + ENERGY);
  float run = exp(-mod(t * 9.0 - id, 14.0) * 0.55);
  v = mix(v, max(tap, run), STREAM);
  float k = floor(t * 1.4), root = floor(hash(vec3(k, 1.0, 1.0)) * 14.0), gap = mod(id - root + 14.0, 14.0);
  float chord = step(gap, 0.2) + step(abs(gap - 2.0), 0.2) + step(abs(gap - 4.0), 0.2);
  v = mix(v, min(chord, 1.0) * exp(-fract(t * 1.4) * 1.8), TOOL);
  v = mix(v, 0.45 * pow(0.5 + 0.5 * sin(t * 1.4 - id * 0.4487990), 6.0), WAIT);
  float last = mod(id, 7.0);
  v = mix(v, step(last, 0.2) + step(abs(last - 2.0), 0.2) + step(abs(last - 4.0), 0.2), DONE);
  v = mix(v, step(0.5, hash(vec3(id, floor(t * 5.0), 9.0))), BREAK);
  return clamp(v, 0.0, 1.0) * (1.0 - DULL);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float turn = 0.12 * t * (1.0 - DONE) * (1.0 - DULL);
  float a = mod(atan(p.x, p.y) + turn, 6.2831853);
  float n = 14.0, unit = 6.2831853 / n;
  float in0 = 0.4, out0 = 0.93;
  // casing under the keys
  o = lay(o, uColorA * 0.3, fill(max(r - 0.965, in0 - 0.045 - r)));
  o = lay(o, metal(sin(atan(p.x, p.y) + 2.2)), line(r - 0.955, 0.02) + line(r - in0 + 0.03, 0.017));
  float id = floor(a / unit), f = (fract(a / unit) - 0.5) * unit;
  float v = press0(id, t);
  vec2 q = vec2(f * r, r);
  float w = unit * 0.5 * r - 0.011;
  float key = max(abs(q.x) - w, max(in0 - q.y, q.y - out0 + 0.035 * v));
  vec3 ivory = mix(uColorB, vec3(1.0), 0.72 - 0.5 * DULL);
  vec3 c = ivory * (0.78 + 0.22 * smoothstep(in0, out0, r)) * (1.0 - 0.1 * smoothstep(0.0, w, q.x));
  c = mix(c, mix(uColorA, uColorB, 0.55), v * (0.45 + 0.55 * smoothstep(in0, out0, r)));
  o = lay(o, c, fill(key));
  o = lay(o, vec3(1.0), smoothstep(0.03, 0.0, abs(q.y - out0 + 0.05)) * fill(key) * 0.6 * (1.0 - v) * (1.0 - DULL));
  o = lay(o, uColorB, exp(-abs(key) * 26.0) * v * 0.45 * step(r, 0.96));
  // black keys sit between whites in groups of two and three
  float g = a / unit + 0.5, bid = mod(floor(g), n), oct = mod(bid, 7.0);
  float has = 1.0 - step(oct, 0.2) - step(abs(oct - 3.0), 0.2);
  float bf = (fract(g) - 0.5) * unit * r;
  float bv = press0(bid + 20.0, t) * (1.0 - DONE) * (1.0 - TOOL);
  float bw = 0.052 + 0.03 * (r - in0);
  float black = max(abs(bf) - bw, max(in0 - r - 0.005, r - 0.72 + 0.025 * bv));
  o = lay(o, uColorA * 0.2, smoothstep(0.03, -0.01, max(abs(bf - 0.018) - bw, max(in0 - r, r - 0.735))) * has * 0.5);
  vec3 ebony = mix(uColorA * 0.12, uColorA * 0.55, smoothstep(bw, -bw, bf) * 0.6 + 0.4 * smoothstep(0.66, 0.7, r));
  o = lay(o, mix(ebony, uColorB, bv * 0.75), fill(black) * has);
  o = lay(o, mix(uColorB, vec3(1.0), 0.3), fill(max(abs(bf + bw * 0.55) - 0.006, max(in0 + 0.04 - r, r - 0.66))) * has * 0.45 * (1.0 - DULL));
  // the sound gathers in the middle
  float loud = 0.0;
  for (int i = 0; i < 14; i++) {
    float k = float(i), kv = press0(k, t);
    loud += kv;
    float b = (k + 0.5) * unit - turn, away = fract(t * 0.9 + k * 0.37);
    vec2 at = vec2(sin(b), cos(b)) * (in0 - 0.06 - 0.3 * away);
    o = lay(o, uColorB, exp(-length(p - at) * 34.0) * kv * (1.0 - away));
  }
  loud = min(loud / 4.0, 1.0);
  o = lay(o, mix(uColorA, uColorB, 0.6), exp(-r * r * mix(38.0, 15.0, loud)) * (0.35 + 0.65 * loud) * (1.0 - 0.5 * DULL));
  o = lay(o, vec3(1.0), exp(-r * r * 150.0) * loud * 0.8);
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
    a: [0.333, 0.361, 0.573],
    b: [0.784, 0.812, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.353, 0.204, 0.839],
    b: [0.847, 0.737, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.455, 0.831],
    b: [0.486, 0.949, 0.925],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.784, 0.282, 0.055],
    b: [1, 0.824, 0.369],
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
 * Piano Ring: piano keys bent into a circle that press with speech.
 * A chord marks each tool call, and a final chord holds when done.
 */
export class OrbuxPianoRing extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-conic-gradient(#fff 0 23deg,var(--orbux-color,#4a3ad0) 24deg 25.7deg);mask:radial-gradient(circle,transparent 34%,#000 36% 66%,transparent 68%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-piano-ring')) {
  customElements.define('orbux-piano-ring', OrbuxPianoRing);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-piano-ring': OrbuxPianoRing;
  }
}
