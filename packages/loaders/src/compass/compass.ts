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

// A small sphere lit from the top left.
vec4 ball(vec4 o, vec2 q, float rad, vec3 dark, vec3 light) {
  float d = length(q) / rad, z = sqrt(max(0.0, 1.0 - d * d));
  float l = clamp(dot(vec3(q / rad, z), vec3(-0.46, 0.62, 0.63)), 0.0, 1.0);
  vec3 c = mix(dark, light, l) + pow(l, 18.0) * 0.5 * (1.0 - 0.7 * DULL);
  return lay(o, c, fill(length(q) - rad));
}

// Settles on a new heading each step, overshooting a little like a real needle.
float heading(float s) {
  float k = floor(s), f = fract(s);
  float from = hash(vec3(k, 1.0, 5.0)) * 5.0 - 2.5, to = hash(vec3(k + 1.0, 1.0, 5.0)) * 5.0 - 2.5;
  return mix(from, to, 1.0 - exp(-f * 7.0) * cos(f * 15.0));
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float a = atan(p.x, p.y);
  o = lay(o, metal(sin(a * 1.0 + 2.2)), fill(r - 0.99));
  o = lay(o, uColorA * 0.3, line(r - 0.83, 0.02));
  vec3 card = mix(mix(uColorA, uColorB, 0.82), vec3(1.0), 0.45 + 0.2 * p.y);
  o = lay(o, card * (1.0 - 0.25 * smoothstep(0.5, 0.82, r)), fill(r - 0.81));
  // degree marks, then a compass rose
  float tick = abs(fract(a / 6.2831853 * 36.0 + 0.5) - 0.5) / 36.0 * 6.2831853 * r;
  float big = step(abs(fract(a / 6.2831853 * 4.0 + 0.5) - 0.5), 0.04);
  vec3 ink = uColorA * 0.42;
  o = lay(o, ink, fill(tick - 0.007 - 0.01 * big) * step(0.69 - 0.05 * big, r) * step(r, 0.77));
  for (int i = 0; i < 2; i++) {
    float k = float(i), turn = (1.0 - k) * 0.7853982;
    vec2 q = abs(p * rot(turn));
    if (q.y > q.x) q = q.yx;
    float len = 0.4 + 0.2 * k, d = q.y - 0.12 * (1.0 - q.x / len);
    float half0 = step(0.0, (p * rot(turn)).x * (p * rot(turn)).y);
    o = lay(o, mix(ink, mix(uColorA, uColorB, 0.55), half0 * 0.8), fill(max(d * 0.95, q.x - len)) * (0.45 + 0.3 * k));
  }
  float th = 0.9 * sin(t * 0.8) + 0.35 * sin(t * 2.1);
  th = mix(th, heading(t * 0.75), TOOL);
  th = mix(th, 0.8 * sin(t * 1.3) + 0.12 * sin(t * 9.0), STREAM);
  th = mix(th, 0.06 * sin(t * 1.4), WAIT);
  th = mix(th, sin(t * 2.3) * 9.0, BREAK);
  th = mix(th, 0.0, max(DONE, DULL));
  vec2 q = p * rot(-th), s = (p - vec2(0.03, -0.045)) * rot(-th);
  float shadow = max(abs(s.x) - 0.085 * (1.0 - abs(s.y) / 0.66), abs(s.y) - 0.66);
  o = lay(o, uColorA * 0.15, smoothstep(0.03, -0.02, shadow) * 0.45);
  float nd = abs(q.x) - 0.085 * (1.0 - abs(q.y) / 0.66);
  vec3 north = mix(mix(uColorA, vec3(0.9, 0.16, 0.14), 0.75 * (1.0 - DULL) * (1.0 - DONE)), uColorB, 0.0);
  vec3 c = q.y > 0.0 ? north : mix(uColorA * 0.35, uColorB, 0.35);
  c *= q.x > 0.0 ? 0.72 : 1.12;
  o = lay(o, uColorB, exp(-max(nd, 0.0) * 18.0) * step(abs(q.y), 0.66) * 0.35 * (TOOL + DONE));
  o = lay(o, c, fill(max(nd * 0.98, abs(q.y) - 0.66)));
  o = ball(o, p, 0.065, uColorA * 0.6, mix(uColorB, vec3(1.0), 0.3));
  // the glass front
  float sweep = smoothstep(0.02, 0.0, abs(length(p - vec2(0.28, -0.32)) - 0.92) - 0.09) * step(p.x, 0.1) * step(0.0, p.y) * fill(r - 0.78);
  o = lay(o, vec3(1.0), sweep * 0.32 * (1.0 - 0.5 * DULL));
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
    a: [0.439, 0.424, 0.502],
    b: [0.824, 0.808, 0.871],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.659, 0.396, 0.102],
    b: [1, 0.875, 0.604],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.082, 0.502, 0.659],
    b: [0.682, 0.973, 0.933],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.733, 0.29, 0.047],
    b: [1, 0.831, 0.361],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.38, 0.447, 0.612],
    b: [0.8, 0.855, 0.957],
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
 * Compass: a brass compass whose needle hunts for each tool.
 * It spins wildly on error and points true when the work is done.
 */
export class OrbuxCompass extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(90deg,transparent 46%,var(--orbux-color-2,#ffe0a0) 47% 53%,transparent 54%),radial-gradient(circle,#fff3 0 60%,var(--orbux-color,#a86a1c) 62%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-compass')) {
  customElements.define('orbux-compass', OrbuxCompass);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-compass': OrbuxCompass;
  }
}
