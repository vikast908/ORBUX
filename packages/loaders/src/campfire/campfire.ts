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

// Close enough to an ellipse's distance for soft edges.
float oval(vec2 p, vec2 b) {
  p += 0.00001;
  float k = length(p / b);
  return k * (k - 1.0) / length(p / (b * b));
}

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float burn = 0.6 + 0.4 * ENERGY;
  burn = mix(burn, 0.24, WAIT);
  burn = mix(burn, 0.84, DONE) * (1.0 - DULL);
  float base = -0.52;
  // warm light around the fire
  float near = length((p - vec2(0.0, -0.2)) * vec2(0.95, 0.85));
  o = lay(o, uColorA, exp(-near * 3.1) * (0.35 + 0.35 * burn) * smoothstep(1.02, 0.75, r) * (1.0 - DULL));
  o = lay(o, uColorA * 0.22, fill(oval(p - vec2(0.0, -0.7), vec2(0.76, 0.17))) * 0.92);
  o = lay(o, uColorA, exp(-length((p - vec2(0.0, -0.66)) * vec2(1.0, 3.4)) * 3.0) * fill(oval(p - vec2(0.0, -0.7), vec2(0.76, 0.17))) * (0.4 + 0.5 * burn) * (1.0 - DULL));
  // stones: the far half goes behind the fire
  for (int pass = 0; pass < 2; pass++) {
    if (pass == 1) {
      // logs, then the flames that wrap them
      for (int i = 0; i < 4; i++) {
        float k = float(i), s = mod(k, 2.0) * 2.0 - 1.0, back = step(k, 1.5);
        vec2 a = vec2(-0.5 * s + 0.1 * back * s, -0.69 + 0.05 * back), b = vec2(0.3 * s, -0.42 + 0.06 * back);
        vec2 l = seg(p, a, b);
        vec2 n = normalize(vec2(a.y - b.y, b.x - a.x));
        float across = dot(p - mix(a, b, l.y), n) * sign(n.y) / 0.07;
        float bark = noise(vec3(l.y * 7.0, across * 3.0, k));
        vec3 wood = mix(uColorA * 0.16, mix(uColorA * 0.45, vec3(0.5, 0.34, 0.24), 0.6 * (1.0 - DULL)), clamp(0.45 + 0.35 * across + 0.4 * (bark - 0.5), 0.0, 1.0));
        float ember = smoothstep(0.35, 1.0, l.y) * smoothstep(0.42, 0.72, noise(vec3(l.y * 13.0, across * 2.5, t * 0.8 + k)));
        wood = mix(wood, mix(uColorA, uColorB, 0.55), ember * (1.0 - DULL) * (0.75 + 0.25 * sin(t * 3.0 + k)));
        o = lay(o, wood, fill(l.x - 0.068));
        o = lay(o, mix(uColorA * 0.55, uColorB, 0.42), fill(oval((p - a) * rot(-0.4 * s), vec2(0.036, 0.068))));
        o = lay(o, uColorA * 0.4, line(oval((p - a) * rot(-0.4 * s), vec2(0.022, 0.04)), 0.004));
      }
      float y = (p.y - base) / (1.34 * burn + 0.02);
      float wob = (noise(vec3(p.x * 3.0, p.y * 2.4 - t * 2.4, t * 0.5)) - 0.5) * 0.36 * clamp(y + 0.15, 0.0, 1.0);
      float x = p.x + wob + BREAK * 0.14 * sin(p.y * 6.0 - t * 14.0) * clamp(y, 0.0, 1.0);
      float lick = noise(vec3(x * 7.0, p.y * 3.4 - t * 3.6, 3.0)) * 0.65 + noise(vec3(x * 15.0, p.y * 6.5 - t * 5.4, 7.0)) * 0.35;
      for (int j = 0; j < 3; j++) {
        // three nested tongues: outer, middle and core
        float m = float(j), tall = y / (1.0 - 0.26 * m);
        float w = (0.4 - 0.12 * m) * pow(max(1.0 - tall, 0.0), 0.8) * smoothstep(-0.16, 0.2, y) * (0.55 + 0.45 * min(burn, 1.0));
        float f = w - abs(x) + (lick - 0.52) * (0.34 - 0.06 * m) * smoothstep(0.0, 0.45, y);
        vec3 c = j == 0 ? uColorA : j == 1 ? mix(uColorA, uColorB, 0.72) : mix(uColorB, vec3(1.0), 0.55);
        float soft = 0.05 - 0.01 * m;
        o = lay(o, c, smoothstep(0.0, soft, f) * step(-0.18, y) * smoothstep(1.0, 0.9, y) * (0.9 - 0.1 * m) * step(0.01, burn));
      }
    }
    for (int i = 0; i < 11; i++) {
      float k = float(i), a = k * 0.5711987 + 0.2;
      vec2 c = vec2(cos(a) * 0.7, -0.7 + sin(a) * 0.15);
      if ((sin(a) > 0.0 ? 0 : 1) != pass) continue;
      float size = 0.095 + 0.03 * hash(vec3(k, 1.0, 1.0));
      vec2 v = p - c;
      float d = oval(v, vec2(size * 1.15, size * 0.85)) + 0.012 * sin(atan(v.y, v.x) * 5.0 + k);
      float glow = clamp(0.5 - 3.0 * dot(v, normalize(vec2(c.x, -0.5))), 0.0, 1.0);
      vec3 rock = mix(uColorA * 0.2, mix(uColorA, vec3(0.6), 0.55), smoothstep(-0.1, 0.1, v.y) * 0.65);
      o = lay(o, mix(rock, uColorB, glow * 0.4 * burn), fill(d));
    }
  }
  for (int i = 0; i < 14; i++) {
    float k = float(i), h = hash(vec3(k, 2.0, 1.0)), go = fract(t * (0.35 + 0.4 * h) + h * 6.0);
    vec2 c = vec2((h - 0.5) * 0.4 + 0.12 * sin(go * 7.0 + k) + (fract(h * 9.0) - 0.5) * 0.7 * go, -0.4 + 1.25 * go);
    float on = step(0.72 - 0.35 * ENERGY - 0.35 * max(TOOL, max(STREAM, BREAK)), fract(h * 17.0)) * (1.0 - go) * (1.0 - DULL) * (1.0 - 0.6 * WAIT);
    float d = length(p - c);
    o = lay(o, mix(uColorA, uColorB, 0.6), (fill(d - 0.012 - 0.006 * TOOL) + exp(-d * 42.0) * 0.6) * on);
  }
  // smoke once it is out
  float puff = noise(vec3(p.x * 3.5 + 0.5 * sin(p.y * 3.0 + t), p.y * 2.6 - t * 1.6, t * 0.3));
  float col = smoothstep(0.34, 0.0, abs(p.x + 0.14 * sin(p.y * 4.0 + t * 1.2)) - 0.12 * (p.y + 0.5)) * smoothstep(-0.55, -0.2, p.y) * smoothstep(0.9, 0.2, p.y);
  o = lay(o, uColorB, col * smoothstep(0.35, 0.75, puff) * 0.6 * DULL);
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
    a: [0.847, 0.408, 0.227],
    b: [1, 0.851, 0.627],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.957, 0.322, 0.055],
    b: [1, 0.839, 0.251],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.078, 0.471, 0.91],
    b: [0.549, 0.965, 1],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.941, 0.227, 0.031],
    b: [1, 0.894, 0.353],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.784, 0.353, 0.227],
    b: [1, 0.784, 0.58],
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
    a: [0.769, 0.059, 0.235],
    b: [1, 0.541, 0.416],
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
 * Campfire: logs and flames in a ring of stones.
 * Embers glow while waiting, and it goes out in smoke when cancelled.
 */
export class OrbuxCampfire extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(ellipse 22% 38% at 50% 56%,#fff,var(--orbux-color-2,#ffd23a) 40%,var(--orbux-color,#ff5a12) 80%,transparent),linear-gradient(transparent 76%,#6a4128 77% 88%,transparent 89%) center/64% 100% no-repeat;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.4 + (this.#now[6] ?? 0) * 1.0;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-campfire')) {
  customElements.define('orbux-campfire', OrbuxCampfire);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-campfire': OrbuxCampfire;
  }
}
