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
  vec2 q = p * rot(-0.32);
  float heart = length(q);
  o = lay(o, uColorB, exp(-heart * 4.4) * 0.75 * (1.0 - 0.6 * WAIT));
  // far half first, then the sun, then the near half
  for (int pass = 0; pass < 2; pass++) {
    float near = float(pass);
    if (pass == 1) {
      float boil = noise(vec3(q * 13.0, t * 0.8));
      float rim = smoothstep(0.05, 0.18, heart);
      vec3 sun = mix(mix(uColorB, vec3(1.0), 0.35 + 0.4 * boil * (1.0 - DULL)), mix(uColorA, uColorB, 0.62), rim * 0.85);
      o = lay(o, sun, fill(heart - 0.18 - 0.012 * boil * ENERGY));
    }
    for (int i = 0; i < 5; i++) {
      float k = float(i), h = hash(vec3(k, 3.0, 2.0));
      float R = 0.31 + k * 0.158;
      float a = -t * (1.7 / (1.0 + k * 0.55)) + k * 2.4;
      vec2 e = q / vec2(1.0, 0.42);
      float away = (length(e) - R) * mix(0.42, 1.0, abs(e.x) / max(length(e), 0.01));
      float half0 = near > 0.5 ? step(q.y, 0.0) : step(0.0, q.y);
      float behind = mod(atan(e.y, e.x) - a, 6.2831853);
      float wake = 0.26 + 0.75 * exp(-behind * mix(1.5, 0.55, STREAM)) * (0.3 + ENERGY) * (1.0 - DONE);
      wake *= 1.0 - BREAK * step(0.5, fract(atan(e.y, e.x) * 2.2 + h));
      o = lay(o, mix(uColorA, uColorB, 0.25 + 0.5 * wake), line(away, 0.006) * wake * half0 * 1.2);
      vec2 c = vec2(cos(a), sin(a) * 0.42) * R;
      c = mix(c, vec2(R, 0.0), DONE);
      c += BREAK * 0.13 * (vec2(sin(t * 3.0 + k * 4.0), cos(t * 2.6 + k * 2.0)));
      if ((c.y <= 0.0 ? 1.0 : 0.0) != near) continue;
      float size = 0.056 + 0.036 * fract(h * 5.0) + 0.028 * step(2.5, k);
      vec2 d = q - c;
      float called = TOOL * step(abs(mod(floor(t * 1.5), 5.0) - k), 0.5);
      o = lay(o, uColorB, exp(-max(length(d) - size, 0.0) * 14.0) * (0.22 + 0.7 * called));
      // lit from the sun, so the bright side always faces it
      float day = clamp(0.5 - 0.62 * dot(d / size, normalize(c + 0.001)) + 0.25, 0.0, 1.0);
      vec3 own = mix(uColorA, uColorB, fract(h * 9.0));
      float bands = 0.85 + 0.15 * sin(d.y / size * 9.0 + h * 9.0);
      o = lay(o, mix(own * 0.35, mix(own, vec3(1.0), 0.25), day) * bands, fill(length(d) - size));
      if (i == 3) {
        float ring0 = length(d * rot(0.4) * vec2(1.0, 3.2)) - size * 1.75;
        o = lay(o, mix(uColorB, vec3(1.0), 0.3), line(ring0, 0.012) * step(0.0, max(-(d * rot(0.4)).y, length(d) - size)) * 0.9);
      }
      o = lay(o, vec3(1.0), line(length(d) - size - 0.055, 0.008) * called);
    }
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
    a: [0.314, 0.345, 0.612],
    b: [0.753, 0.776, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.353, 0.31, 0.941],
    b: [1, 0.788, 0.478],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.043, 0.478, 0.847],
    b: [0.478, 0.965, 0.894],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.278, 0.059],
    b: [1, 0.816, 0.345],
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
 * Solar System: planets circling a sun, each with a glowing wake.
 * Tool calls pick out one planet, and they line up when the work is done.
 */
export class OrbuxSolarSystem extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color-2,#ffd27a) 0 14%,transparent 16%),repeating-radial-gradient(circle,transparent 0 12%,var(--orbux-color,#5a5cf0) 12.5% 13.5%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-solar-system')) {
  customElements.define('orbux-solar-system', OrbuxSolarSystem);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-solar-system': OrbuxSolarSystem;
  }
}
