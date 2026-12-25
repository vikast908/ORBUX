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

vec2 rock(int i) { return i == 0 ? vec2(-0.3, -0.12) : i == 1 ? vec2(0.36, 0.34) : vec2(0.28, -0.46); }
float bulk(int i) { return i == 0 ? 0.2 : i == 1 ? 0.135 : 0.095; }
// Straight lines far away, rings close to a stone.
float furrow(vec2 p) {
  float f = p.y + 0.05 * sin(p.x * 2.6);
  float near = 0.0, ring0 = f;
  for (int i = 0; i < 3; i++) {
    float d = length(p - rock(i)) - bulk(i);
    float w = smoothstep(0.27 + bulk(i) * 0.4, 0.2 + bulk(i) * 0.4, d);
    if (w > near) { near = w; ring0 = d; }
  }
  return mix(near > 0.5 ? ring0 : f, length(p), DONE);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = fill(r - 0.98);
  float n = mix(44.0, 74.0, smoothstep(70.0, 240.0, uRes.y));
  float e = 0.006;
  vec2 q = p + BREAK * 0.1 * (vec2(noise(vec3(p * 6.0, 1.0)), noise(vec3(p * 6.0, 5.0))) - 0.5) * 2.0;
  float f = furrow(q);
  vec2 slope = vec2(furrow(q + vec2(e, 0.0)) - f, furrow(q + vec2(0.0, e)) - f) / e;
  slope /= max(length(slope), 1.0);
  // the rake crosses the sand; lines are fresh behind it
  float go = mix(fract(t * 0.2), fract(t * 0.42), STREAM);
  float at = -1.15 + 2.3 * go;
  float busy = (1.0 - WAIT) * (1.0 - DONE) * (1.0 - DULL) * (1.0 - BREAK);
  float fresh = smoothstep(0.02, -0.02, p.x - at);
  float deep = mix(0.62, mix(0.42, 1.0, fresh), busy);
  deep = mix(deep, 0.4, WAIT);
  float cut0 = sin(f * n), dent = cos(f * n);
  float light = 0.62 + 0.36 * deep * cut0 * dot(slope, normalize(vec2(-0.5, 0.8)));
  light -= 0.1 * deep * smoothstep(0.2, 1.0, -dent);
  light += 0.1 * (noise(vec3(p * 70.0, 1.0)) - 0.5) + 0.07 * p.y;
  vec3 sand = mix(mix(uColorA, uColorB, 0.18), mix(uColorB, vec3(1.0), 0.28), clamp(light, 0.0, 1.0));
  sand = mix(sand, uColorB, exp(-abs(p.x - at + 0.12) * 7.0) * busy * 0.3);
  o = lay(o, sand, body);
  float wave = pow(0.5 + 0.5 * sin(length(p) * 9.0 - t * 2.0), 6.0);
  o = lay(o, mix(uColorB, vec3(1.0), 0.6), DONE * wave * 0.35 * body);
  for (int i = 0; i < 3; i++) {
    float size = bulk(i) * (1.0 - DONE * (i == 0 ? 0.0 : 0.25));
    vec2 c = mix(rock(i), i == 0 ? vec2(0.0) : rock(i) * 1.02, DONE);
    vec2 v = (p - c) * rot(float(i) * 1.1) * vec2(1.0, 1.16);
    float lump = size * (0.93 + 0.1 * noise(vec3(v * 5.0 / size * 0.4, float(i))));
    float d = length(v) - lump;
    o = lay(o, uColorA * 0.25, smoothstep(0.09, -0.02, length(p - c - vec2(0.05, -0.06)) - size) * 0.5 * body);
    float z = sqrt(max(0.0, 1.0 - dot(p - c, p - c) / (size * size)));
    float l = clamp(dot(vec3((p - c) / size, z), vec3(-0.45, 0.6, 0.66)), 0.0, 1.0);
    float called = TOOL * step(abs(mod(floor(t * 1.5), 3.0) - float(i)), 0.5);
    vec3 stone = mix(uColorA * 0.24, mix(uColorA, vec3(0.75), 0.4), l * (0.75 + 0.4 * noise(vec3(p * 22.0, 3.0))));
    o = lay(o, mix(stone, uColorB, 0.55 * called), fill(d) * body);
    o = lay(o, mix(uColorB, vec3(1.0), 0.6), line(d - 0.045, 0.01) * called * body);
  }
  // the rake
  vec2 k = p - vec2(at, 0.0);
  float comb = box(k, vec2(0.022, 0.33), 0.008);
  float teeth = max(abs(k.x + 0.035) - 0.03, max(abs(fract(k.y / 0.0825) - 0.5) * 0.0825 - 0.01, abs(k.y) - 0.33));
  float handle = seg(k, vec2(0.0), vec2(0.62, 0.12)).x - 0.018;
  o = lay(o, uColorA * 0.2, fill(min(comb, handle) - 0.012) * 0.3 * busy * body);
  o = lay(o, mix(uColorA * 0.45, uColorB, 0.22 + 0.2 * step(0.0, k.y)), fill(min(min(comb, teeth), handle)) * busy * body);
  o = lay(o, metal(sin(atan(p.x, p.y) + 2.2)), line(r - 0.955, 0.028));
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
    a: [0.427, 0.439, 0.565],
    b: [0.839, 0.851, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.659, 0.443, 0.235],
    b: [0.984, 0.89, 0.741],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.165, 0.514, 0.627],
    b: [0.776, 0.965, 0.933],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.722, 0.337, 0.11],
    b: [1, 0.867, 0.596],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.392, 0.471, 0.62],
    b: [0.831, 0.878, 0.957],
    move: [0.18, 0, 0, 1],
    pose: [0, 0, 0.6, 0],
  },
  done: {
    a: [0.11, 0.541, 0.345],
    b: [0.706, 0.953, 0.761],
    move: [0.3, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.722, 0.165, 0.188],
    b: [1, 0.706, 0.604],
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
 * Zen Garden: raked sand flowing around three stones.
 * A rake draws the lines, and perfect rings remain when the work is done.
 */
export class OrbuxZenGarden extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 38% 58%,#555 0 10%,transparent 11%),repeating-radial-gradient(circle at 38% 58%,var(--orbux-color-2,#f3dcb8) 0 4%,var(--orbux-color,#b98a56) 5% 6%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-zen-garden')) {
  customElements.define('orbux-zen-garden', OrbuxZenGarden);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-zen-garden': OrbuxZenGarden;
  }
}
