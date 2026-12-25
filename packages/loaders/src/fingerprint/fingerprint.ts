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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  vec2 q = p;
  q.y += BREAK * 0.075 * (step(0.0, p.x) * 2.0 - 1.0);
  float shape = length(q * vec2(1.32, 1.02)) - 0.94 + 0.05 * q.y;
  float inside = smoothstep(0.03, -0.09, shape);
  // rings round a core that lean over into a loop lower down
  vec2 g = q - vec2(0.03, 0.06);
  g.x += 0.13 * sin(g.y * 2.4 + 0.6);
  g += 0.07 * (vec2(noise(vec3(q * 2.6, 1.0)), noise(vec3(q * 2.6, 8.0))) - 0.5) * 2.0;
  float up = length(g * vec2(1.25, 1.0));
  float low = abs(g.x) * 1.25 + 0.06 * sin(g.y * 5.0);
  float field = mix(up, sqrt(low * low + 0.012) + max(0.0, -g.y) * 0.24, smoothstep(0.05, -0.55, g.y));
  float n = mix(10.0, 14.5, smoothstep(70.0, 260.0, uRes.y));
  float wave = cos(field * n * 6.2831853);
  // breaks and pores, as in a real print
  float gap = smoothstep(0.13, 0.19, noise(vec3(q * 9.0, 5.0))) * (1.0 - 0.35 * step(0.8, noise(vec3(q * 34.0, 2.0))));
  float soft = clamp(px * n * 2.6, 0.12, 0.9);
  float ridge = smoothstep(-soft, soft, wave - 0.12) * gap * inside;
  float at = mix(sin(t * 1.5) * 1.02, 1.05 - fract(t * 0.75) * 2.1, max(STREAM, TOOL));
  float scan = p.y - at;
  float busy = (1.0 - WAIT) * (1.0 - DONE) * (1.0 - DULL);
  float after = exp(-abs(scan) * 3.4) * busy;
  float lit = 0.36 + 0.75 * after;
  lit = mix(lit, 0.42 + 0.22 * sin(t * 1.8 - field * 7.0), WAIT);
  lit = mix(lit, 0.92 + 0.08 * sin(field * 14.0 - t * 3.0), DONE);
  lit = mix(lit, 0.75 * step(0.3, hash(vec3(floor(p.y * 16.0), floor(t * 9.0), 1.0))) + 0.25, BREAK);
  vec3 c = mix(uColorA, uColorB, clamp(lit * 0.95 - 0.15, 0.0, 0.72));
  o = lay(o, uColorB, inside * (0.05 + 0.2 * after + 0.12 * DONE));
  o = lay(o, mix(c, vec3(1.0), 0.45 * after * (1.0 - DULL)), ridge * (0.6 + 0.4 * lit));
  o = lay(o, uColorB, exp(-abs(scan) * 20.0) * smoothstep(0.98, 0.72, abs(p.x)) * busy * 0.55 * smoothstep(1.05, 0.95, r));
  o = lay(o, mix(uColorB, vec3(1.0), 0.6), line(scan, 0.007) * smoothstep(0.9, 0.7, abs(p.x)) * busy * smoothstep(1.02, 0.95, r));
  // tool calls: the points an examiner would mark
  for (int i = 0; i < 5; i++) {
    float k = float(i), a = k * 2.4 + 0.7;
    vec2 m = p - vec2(cos(a) * 0.4, sin(a) * 0.55);
    float on = TOOL * step(k, mod(floor(t * 2.6), 6.0));
    float sq = abs(max(abs(m.x), abs(m.y)) - 0.095);
    o = lay(o, uColorA * 0.5, fill(sq - 0.02) * on * 0.8);
    o = lay(o, mix(uColorB, vec3(1.0), 0.55), (fill(sq - 0.01) + fill(length(m) - 0.022)) * on);
  }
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
    a: [0.322, 0.373, 0.62],
    b: [0.659, 0.722, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.227, 0.322, 0.925],
    b: [0.486, 0.925, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.031, 0.502, 0.816],
    b: [0.345, 0.965, 0.8],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.8, 0.29, 0.047],
    b: [1, 0.808, 0.298],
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
 * Fingerprint: glowing ridges with a scan passing over them.
 * The halves do not match on error, and it is fully lit when done.
 */
export class OrbuxFingerprint extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-radial-gradient(ellipse 80% 100% at 50% 60%,var(--orbux-color-2,#6fe8ff) 0 3%,transparent 4% 8%);border-radius:46%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-fingerprint')) {
  customElements.define('orbux-fingerprint', OrbuxFingerprint);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fingerprint': OrbuxFingerprint;
  }
}
