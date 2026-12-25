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

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}

// One sheet hinged at the spine. turn runs from 0 (flat right) to 1 (flat left).
vec4 sheet(vec4 o, vec2 p, float turn, float seed, float show) {
  float a = turn * 3.14159265, c = cos(a), up = sin(a);
  float wide = 0.78 * (abs(c) < 0.03 ? 0.03 : c);
  float u = p.x / wide;
  // paper bends: it rises from the spine, then falls toward the edge
  float bend = 0.13 * sin(clamp(u, 0.0, 1.0) * 2.5) * (1.0 - 0.4 * up) + 0.36 * up * u * (1.0 - 0.25 * u);
  float y = p.y - bend;
  float d = max(max(-u, u - 1.0) * abs(wide), abs(y) - 0.44);
  float side = c > 0.0 ? 1.0 : 0.0;
  vec3 paper = mix(uColorB, vec3(1.0), 0.72 - 0.45 * DULL) * (0.8 + 0.2 * smoothstep(0.0, 0.35, u)) * (1.0 - 0.18 * up);
  o = lay(o, paper, fill(d) * show);
  float ln = (y + 0.36) / 0.09, row = floor(ln);
  float len = 0.62 + 0.24 * hash(vec3(row, seed, side));
  float s = side > 0.5 ? u : 1.0 - u;
  float text = box(vec2(0.0, fract(ln) - 0.5) * 0.09, vec2(1.0, 0.0125), 0.0) ;
  float ink = fill(text) * step(0.1, s) * step(s, len) * step(0.0, row) * step(row, 7.0) * step(0.18, hash(vec3(floor(s * 17.0), row, seed)));
  return lay(o, mix(uColorA, uColorB, 0.3), ink * fill(d + 0.01) * show * 0.85);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  vec2 q = p + vec2(0.0, 0.12);
  float open = 1.0 - DONE;
  float ax = abs(q.x);
  // light rising from the pages
  float glow = exp(-length(vec2(q.x * 0.8, max(q.y - 0.15, 0.0) * 1.15 + max(-q.y, 0.0) * 2.0)) * 2.6);
  o = lay(o, uColorB, glow * (0.3 + 0.35 * ENERGY) * open * (1.0 - DULL));
  float curve = 0.13 * sin(clamp(ax / 0.78, 0.0, 1.0) * 2.5);
  float cover = max(ax - 0.84, abs(q.y - curve * 0.75 + 0.035) - 0.49);
  o = lay(o, mix(uColorA * 0.55, uColorA, smoothstep(0.9, 0.2, ax)), fill(cover) * open);
  for (int i = 0; i < 3; i++) {
    float k = float(i), dy = 0.045 - 0.015 * k;
    float block = max(ax - 0.795 + 0.006 * k, abs(q.y - curve + dy) - 0.44);
    o = lay(o, mix(uColorA, mix(uColorB, vec3(1.0), 0.5), 0.6 + 0.13 * k), fill(block) * open);
  }
  o = sheet(o, q, 0.0, 2.0, open);
  o = sheet(o, q, 1.0, 5.0, open);
  // tool calls mark a line
  float row = floor(hash(vec3(floor(t * 1.5), 1.0, 1.0)) * 7.0), sideNow = mod(floor(t * 1.5), 2.0) * 2.0 - 1.0;
  float mark = box(vec2(q.x - sideNow * 0.42, q.y - curve + 0.315 - row * 0.09), vec2(0.31 * smoothstep(0.0, 0.4, fract(t * 1.5)), 0.036), 0.012);
  o = lay(o, uColorB * vec3(1.0, 0.9, 0.55), fill(mark) * TOOL * 0.55);
  o = lay(o, mix(uColorA, vec3(1.0), 0.15), line(mark, 0.006) * TOOL);
  // turning sheets, the lowest first
  float still = max(WAIT, max(DULL, DONE));
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float go = fract(t * 0.36 + k / 3.0);
    float turn = smoothstep(0.0, 1.0, clamp(go * mix(2.2, 1.25, STREAM), 0.0, 1.0));
    float show = step(turn, 0.985) * step(0.015, turn) * (1.0 - still) * (1.0 - BREAK);
    show *= i == 0 ? 1.0 : STREAM;
    if (show > 0.01) o = sheet(o, q, turn, k + floor(t * 0.36 + k / 3.0) * 3.0, show);
  }
  o = lay(o, uColorA * 0.3, exp(-ax * 26.0) * fill(cover + 0.05) * 0.55 * open);
  // error: sheets fly off
  for (int i = 0; i < 4; i++) {
    float k = float(i), go = fract(t * 0.4 + k * 0.25);
    vec2 c = vec2((k - 1.5) * 0.36 * (0.5 + go), -0.1 + 0.85 * go);
    vec2 v = (p - c) * rot(sin(t * 2.0 + k * 2.0) * 0.8 + k);
    float d = box(v, vec2(0.11, 0.145), 0.008);
    o = lay(o, mix(uColorB, vec3(1.0), 0.65), fill(d) * BREAK * (1.0 - go));
    o = lay(o, uColorA, fill(max(d + 0.03, abs(fract(v.y * 18.0) - 0.5) * 0.055 - 0.01)) * BREAK * (1.0 - go) * 0.8);
  }
  // done: the closed cover
  vec2 b = p * rot(0.14);
  float shut = box(b, vec2(0.52, 0.68), 0.05);
  float edge0 = box(b - vec2(0.045, -0.045), vec2(0.5, 0.67), 0.04);
  o = lay(o, uColorB, exp(-max(shut, 0.0) * 7.0) * 0.4 * DONE);
  o = lay(o, mix(uColorB, vec3(1.0), 0.5), fill(edge0) * DONE);
  o = lay(o, mix(uColorA * 0.62, mix(uColorA, uColorB, 0.35), smoothstep(-0.9, 0.9, b.y - b.x)), fill(shut) * DONE);
  o = lay(o, uColorA * 0.45, line(b.x + 0.41, 0.012) * fill(shut) * DONE);
  vec2 m = b - vec2(0.05, 0.0);
  float orn = min(abs(box(m, vec2(0.36, 0.56), 0.03)) - 0.008, min(abs(length(m) - 0.2) - 0.012, min(seg(m, vec2(-0.09, 0.0), vec2(-0.025, -0.07)).x, seg(m, vec2(-0.025, -0.07), vec2(0.1, 0.08)).x) - 0.02));
  o = lay(o, mix(uColorB, vec3(1.0), 0.35), fill(orn) * DONE);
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
    a: [0.353, 0.38, 0.588],
    b: [0.812, 0.839, 0.949],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.416, 0.243, 0.847],
    b: [0.886, 0.8, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.471, 0.722],
    b: [0.698, 0.965, 0.925],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.722, 0.282, 0.059],
    b: [1, 0.875, 0.588],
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
 * Open Book: a book whose pages turn as it writes.
 * Pages come loose on error, and the book closes when the work is done.
 */
export class OrbuxOpenBook extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(90deg,#fff 0 49%,var(--orbux-color,#7a4ae0) 49% 51%,#fff 51%) center/84% 60% no-repeat;filter:drop-shadow(0 4px 0 var(--orbux-color,#7a4ae0));';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-open-book')) {
  customElements.define('orbux-open-book', OrbuxOpenBook);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-open-book': OrbuxOpenBook;
  }
}
