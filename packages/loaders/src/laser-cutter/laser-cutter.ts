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

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}

float outline(float a, float kind) {
  if (kind < 0.5) return 0.46 / cos(mod(a + 0.5235988, 1.0471976) - 0.5235988);
  if (kind < 1.5) { float f = abs(mod(a + 0.6283185, 1.2566371) - 0.6283185); return 0.235 / (cos(f) * 0.42 + sin(f) * 0.86); }
  if (kind < 2.5) return 0.45 + 0.1 * cos(a * 6.0);
  return 0.47 + 0.05 * clamp(cos(a * 9.0) * 3.0, -1.0, 1.0);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float speed = 0.32, run = fract(t * speed), job = floor(t * speed);
  float kind = mix(0.0, mod(job, 4.0), step(0.02, TOOL + ENERGY));
  kind = DONE > 0.5 ? 1.0 : kind;
  float a = atan(p.x, p.y);
  a = mod(a, 6.2831853);
  float made = mix(min(run / 0.86, 1.0) * 6.2831853, 6.2831853, max(DONE, DULL));
  made = mix(made, 0.0, WAIT);
  // brushed plate
  float grain = noise(vec3(p.x * 3.0, p.y * 70.0, 1.0));
  vec3 plate = mix(uColorA * 0.24, mix(uColorA, uColorB, 0.4) * 0.72, 0.35 + 0.3 * p.y + 0.4 * grain);
  o = lay(o, plate, fill(r - 0.97));
  o = lay(o, mix(uColorA, uColorB, 0.6), line(r - 0.95, 0.018) * 0.85);
  vec2 bolt = abs(p) - 0.61;
  o = lay(o, uColorA * 0.12, fill(length(bolt) - 0.04));
  float R = outline(a, kind);
  float d = (r - R) * 0.86;
  // where the beam is now
  float ha = mix(made, a, 0.0);
  float hr = outline(mod(ha, 6.2831853), kind);
  vec2 spot = vec2(sin(ha), cos(ha)) * hr;
  spot += BREAK * 0.2 * (vec2(noise(vec3(t * 7.0, 1.0, 1.0)), noise(vec3(t * 7.0, 5.0, 1.0))) - 0.5) * 2.0;
  float cut0 = step(a, made);
  float hot = exp(-(made - a) * 0.75) * cut0 * (1.0 - DONE) * (1.0 - DULL);
  // the finished piece lifts a little and catches the light
  float inner = fill(d + 0.015);
  float ready = max(DONE, smoothstep(0.86, 0.9, run) * (1.0 - WAIT) * (1.0 - DULL));
  float sheen = 0.5 + 0.5 * cos((p.x + p.y) * 5.0 - t * 2.4);
  o = lay(o, mix(mix(uColorA, uColorB, 0.55 + 0.45 * sheen), vec3(1.0), 0.35 * sheen), inner * ready);
  o = lay(o, uColorB, line(d, 0.004) * 0.35 * (1.0 - cut0));
  o = lay(o, uColorA * 0.06, line(d, 0.017) * cut0);
  o = lay(o, uColorB, exp(-abs(d) * 20.0) * hot * 0.85 * fill(r - 0.96));
  o = lay(o, mix(uColorB, vec3(1.0), 0.75), line(d, 0.013) * clamp(hot * 1.4 + 0.75 * ready, 0.0, 1.0));
  float on = (1.0 - WAIT) * (1.0 - DONE) * (1.0 - DULL) * step(run, 0.87);
  on = max(on, BREAK);
  vec2 lens = vec2(0.0, 0.97);
  vec2 beam = seg(p, spot, lens);
  o = lay(o, uColorB, exp(-beam.x * 30.0) * on * 0.75);
  o = lay(o, vec3(1.0), fill(beam.x - 0.009) * on);
  float glow = length(p - spot);
  o = lay(o, uColorB, exp(-glow * 8.0) * on);
  o = lay(o, vec3(1.0), exp(-glow * glow * 700.0) * on);
  for (int i = 0; i < 14; i++) {
    float k = float(i), h = hash(vec3(k, 1.0, 8.0)), age = fract(t * (1.3 + h) + h * 7.0);
    float go = k * 0.4488 + h;
    vec2 v = vec2(cos(go), sin(go)) * (0.14 + 0.3 * h + 0.22 * BREAK);
    vec2 s = spot + v * age - vec2(0.0, 0.26 * age * age);
    vec2 tail = spot + v * max(age - 0.14, 0.0) - vec2(0.0, 0.26 * age * age * 0.7);
    o = lay(o, mix(uColorB, vec3(1.0), 0.6 * (1.0 - age)), fill(seg(p, s, tail).x - 0.007) * (1.0 - age) * on * step(0.45 - 0.45 * BREAK, h));
  }
  o = lay(o, metal(p.x / 0.09), fill(box(p - lens, vec2(0.085, 0.045), 0.02)));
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
    a: [0.353, 0.384, 0.518],
    b: [0.761, 0.796, 0.894],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.439, 0.22, 0.847],
    b: [1, 0.682, 0.894],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.471, 0.753],
    b: [0.525, 0.984, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.784, 0.259, 0.055],
    b: [1, 0.831, 0.361],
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
 * Laser Cutter: a beam cutting shapes from a steel plate.
 * Each tool call is a new shape, and the finished piece shines when done.
 */
export class OrbuxLaserCutter extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:conic-gradient(var(--orbux-color-2,#ffd27a) 0 12%,transparent 13%),radial-gradient(circle,var(--orbux-color,#c43f1a) 0 40%,#4a5060 42%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-laser-cutter')) {
  customElements.define('orbux-laser-cutter', OrbuxLaserCutter);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-laser-cutter': OrbuxLaserCutter;
  }
}
