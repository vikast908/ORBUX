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

float box(vec2 p, vec2 b, float corner) {
  vec2 d = abs(p) - b + corner;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner;
}

// Polished metal: x runs from -1 to 1 across a rounded surface.
vec3 metal(float x) {
  float s = 0.5 + 0.5 * cos((x + 0.38) * 3.3);
  vec3 c = mix(uColorA * 0.38, mix(uColorA, uColorB, 0.85), s * s);
  return mix(c, vec3(1.0), smoothstep(0.9, 1.0, s) * 0.45 * (1.0 - DULL));
}

float vase(float s) {
  return 0.2 + 0.2 * sin(s * 3.6 + 0.35) + 0.1 * smoothstep(0.78, 1.0, s) + 0.03;
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float cyc = fract(t * 0.1);
  float built = uProgress >= 0.0 ? uProgress : min(cyc / 0.88, 1.0);
  built = mix(built, 1.0, DONE);
  built = mix(built, uProgress >= 0.0 ? uProgress : 0.55, max(WAIT, DULL));
  float floor0 = -0.66, tall = 1.04, head = floor0 + tall * built;
  // the frame: two posts and the bed
  float x = abs(p.x);
  vec3 dark = uColorA * 0.42;
  o = lay(o, metal((x - 0.76) / 0.04), fill(box(vec2(x - 0.76, p.y + 0.02), vec2(0.034, 0.62), 0.01)) * 0.95);
  o = lay(o, metal(p.x), fill(box(p - vec2(0.0, 0.63), vec2(0.795, 0.035), 0.015)));
  o = lay(o, mix(dark, uColorB, 0.25 + 0.3 * smoothstep(0.6, -0.6, p.x)), fill(box(p - vec2(0.0, floor0 - 0.05), vec2(0.66, 0.045), 0.02)));
  o = lay(o, dark, fill(box(p - vec2(0.0, floor0 - 0.17), vec2(0.8, 0.075), 0.03)));
  o = lay(o, mix(uColorB, vec3(1.0), 0.4), fill(length(p - vec2(0.62, floor0 - 0.17)) - 0.022) * (0.5 + 0.5 * sin(t * 4.0)) * (1.0 - DULL));
  // the part, one ridge per layer
  float s = (p.y - floor0) / tall;
  float layers = 34.0, row = floor(s * layers);
  float slip = BREAK * 0.3 * (hash(vec3(row, 4.0, 1.0)) - 0.5) * smoothstep(0.35, 0.6, s);
  float X = p.x - slip, w = vase(clamp(s, 0.0, 1.0));
  float ridge = 0.5 + 0.5 * cos((fract(s * layers) - 0.5) * 6.2831853);
  float part = fill(max(abs(X) - w - 0.006 * ridge, max(floor0 - p.y, p.y - head)));
  float round0 = clamp(X / w, -1.0, 1.0);
  float twist = 0.5 + 0.5 * cos(asin(round0) * 7.0 + s * 5.0);
  float light = 0.35 + 0.6 * smoothstep(0.9, -0.6, round0) + 0.14 * twist;
  vec3 c = mix(uColorA * 0.6, uColorB, clamp(light - 0.12, 0.0, 1.0)) * (0.78 + 0.26 * ridge);
  c = mix(c, vec3(1.0), smoothstep(0.12, 0.0, abs(round0 + 0.45)) * 0.35 * (1.0 - DULL));
  c = mix(c, mix(uColorB, vec3(1.0), 0.6), DONE * 0.5 * exp(-pow((s - fract(t * 0.4) * 1.5) * 7.0, 2.0)));
  o = lay(o, mix(uColorA, uColorB, 0.4), line(abs(X) - w, 0.004) * step(head, p.y) * step(p.y, floor0 + tall) * 0.35);
  o = lay(o, c, part);
  // the carriage and nozzle ride on the newest layer
  float reach = vase(built) * 0.9;
  float nx = reach * sin(t * mix(5.0, 9.0, 0.5));
  nx = mix(nx, reach * (floor(fract(t * 1.4) * 4.0) / 1.5 - 1.0), TOOL);
  nx = mix(nx, 0.52, max(WAIT, max(DONE, DULL)));
  float lift = mix(0.0, 0.05, max(WAIT, DONE));
  vec2 q = p - vec2(nx, head + lift);
  o = lay(o, metal((q.y - 0.17) * 18.0), fill(box(vec2(p.x, q.y - 0.17), vec2(0.76, 0.016), 0.005)) * step(p.y, 0.62));
  float work = (1.0 - WAIT) * (1.0 - DONE) * (1.0 - DULL);
  float fresh = exp(-abs(p.y - head) * 40.0) * fill(abs(X) - w) * exp(-abs(q.x) * 4.0);
  o = lay(o, mix(uColorB, vec3(1.0), 0.6), fresh * work);
  o = lay(o, uColorB, exp(-length(q) * 11.0) * 0.85 * work);
  o = lay(o, mix(uColorA, uColorB, 0.65), fill(max(abs(q.x) - 0.014 - q.y * 0.75, abs(q.y - 0.045) - 0.045)));
  o = lay(o, mix(dark, uColorB, 0.3 + 0.35 * smoothstep(0.09, -0.09, q.x)), fill(box(q - vec2(0.0, 0.16), vec2(0.088, 0.075), 0.018)));
  o.a *= 1.0 - smoothstep(0.93, 1.0, length(uv));
  vec3 outCol = clamp(o.rgb, 0.0, 1.0);
  float alpha = o.a;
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
    a: [0.412, 0.424, 0.541],
    b: [0.788, 0.804, 0.886],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.851, 0.345, 0.102],
    b: [1, 0.816, 0.557],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.494, 0.769],
    b: [0.541, 0.969, 0.886],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.761, 0.227, 0.133],
    b: [1, 0.788, 0.369],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.376, 0.471, 0.643],
    b: [0.776, 0.839, 0.949],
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
 * 3D Printer: a vase printed layer by layer under a moving nozzle.
 * With `progress` set, the height shows exactly how much is built.
 */
export class OrbuxPrinter3d extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-linear-gradient(var(--orbux-color-2,#ffc88a) 0 3%,var(--orbux-color,#e0651a) 3% 7%);clip-path:polygon(34% 14%,66% 14%,58% 34%,74% 62%,60% 88%,40% 88%,26% 62%,42% 34%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-printer-3d')) {
  customElements.define('orbux-printer-3d', OrbuxPrinter3d);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-printer-3d': OrbuxPrinter3d;
  }
}
