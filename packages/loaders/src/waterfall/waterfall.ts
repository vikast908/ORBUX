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

// Close enough to an ellipse's distance for soft edges.
float oval(vec2 p, vec2 b) {
  p += 0.00001;
  float k = length(p / b);
  return k * (k - 1.0) / length(p / (b * b));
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
  float lip = 0.46 + 0.03 * sin(p.x * 9.0), pool = -0.46;
  // sky behind, then the cliff in broken blocks
  o = lay(o, mix(uColorB, vec3(1.0), 0.35 + 0.3 * p.y), body);
  float far = 0.62 + 0.13 * sin(p.x * 4.0 + 1.0) + 0.05 * sin(p.x * 11.0);
  o = lay(o, mix(uColorA, uColorB, 0.62), fill(p.y - far) * body);
  float side = abs(p.x + 0.04 * sin(p.y * 5.0));
  vec2 warp = p + 0.16 * (vec2(noise(vec3(p * 3.4, 6.0)), noise(vec3(p * 3.4, 11.0))) - 0.5);
  vec2 g = vec2(warp.x * 4.6 + 0.6 * sin(p.y * 4.0), 0.0);
  g.y = warp.y * 3.8 + 0.61 * floor(g.x);
  float block = hash(vec3(floor(g), 1.0));
  vec2 b = abs(fract(g) - 0.5);
  float crack = smoothstep(0.38, 0.5, max(b.x, b.y));
  float grain = noise(vec3(p * vec2(9.0, 13.0), 2.0));
  vec3 rock = mix(uColorA * 0.28, mix(uColorA, uColorB, 0.28), clamp(0.2 + 0.5 * block + 0.4 * grain - 0.55 * crack + 0.25 * p.y, 0.0, 1.0));
  float top = 0.5 + 0.16 * smoothstep(0.3, 0.6, side) + 0.04 * sin(p.x * 13.0);
  o = lay(o, rock, fill(p.y - top) * body);
  o = lay(o, mix(uColorA, uColorB, 0.5) * vec3(0.75, 1.0, 0.7), smoothstep(0.05, 0.0, abs(p.y - top + 0.01)) * step(0.27, side) * step(0.4, noise(vec3(p.x * 18.0, 3.0, 1.0))) * body);
  // falling water in long streaks
  float flow = 0.26 + 0.07 * STREAM + 0.05 * TOOL * step(0.5, fract(t * 1.3)) - 0.12 * WAIT - 0.04 * DULL;
  flow *= 1.0 - 0.93 * DONE;
  float fallen = (lip - p.y);
  float w = flow * (0.82 + 0.25 * smoothstep(0.0, 0.9, fallen)) + 0.02 * sin(p.y * 9.0 + t * 3.0);
  float speed = t * 3.2 - 0.6 * fallen * fallen;
  float s1 = noise(vec3(p.x * 19.0, p.y * 1.5 + speed, 1.0)), s2 = noise(vec3(p.x * 41.0, p.y * 2.6 + speed * 1.35, 4.0));
  float streak = s1 * 0.6 + s2 * 0.4;
  float sheet = smoothstep(w + 0.03, w - 0.05, side + 0.05 * (s2 - 0.5)) * smoothstep(lip + 0.02, lip - 0.02, p.y) * step(pool - 0.05, p.y);
  sheet *= 1.0 - BREAK * step(0.52, noise(vec3(p.x * 4.0, p.y * 3.0 + t * 2.6, 9.0)));
  vec3 water = mix(mix(uColorA, uColorB, 0.55), vec3(1.0), smoothstep(0.3, 0.75, streak) * (1.0 - 0.6 * DULL));
  o = lay(o, water, sheet * (0.82 + 0.18 * streak) * body);
  // the pool, with rings spreading from the foot of the fall
  float deep = clamp((pool - p.y) / 0.5, 0.0, 1.0);
  vec2 v = vec2(p.x, (p.y - pool) * 2.7);
  float wild = (0.35 + ENERGY) * (1.0 - 0.95 * DONE);
  float ripple = sin(length(v) * 26.0 - t * 5.0 + 2.0 * noise(vec3(v * 3.0, t * 0.5)));
  vec3 lake = mix(mix(uColorA, uColorB, 0.55), uColorA * 0.55, deep);
  lake = mix(lake, mix(uColorB, vec3(1.0), 0.5), smoothstep(0.55, 1.0, ripple) * wild * exp(-length(v) * 0.9));
  // still water mirrors the cliff and a small moon
  float moon = length((p - vec2(0.0, 0.72)) * vec2(1.0, 1.0)) - 0.1;
  o = lay(o, mix(uColorB, vec3(1.0), 0.75), (fill(moon) + 0.5 * exp(-max(moon, 0.0) * 9.0)) * DONE * step(top, p.y + 0.02) * body);
  float mirror = length((p - vec2(0.02 * sin(p.y * 60.0 + t), -0.7)) * vec2(1.0, 1.3)) - 0.1;
  lake = mix(lake, mix(uColorB, vec3(1.0), 0.75), (fill(mirror) + 0.45 * exp(-max(mirror, 0.0) * 7.0)) * DONE);
  o = lay(o, lake, fill(p.y - pool - 0.012 * sin(p.x * 20.0 + t * 3.0) * wild) * body);
  float mist = noise(vec3(p.x * 4.0, p.y * 5.0 - t * 0.8, t * 0.4));
  o = lay(o, vec3(1.0), smoothstep(0.5, 0.0, length((p - vec2(0.0, pool + 0.04)) * vec2(1.0 , 2.1)) - 0.04) * smoothstep(0.25, 0.8, mist) * 0.85 * (0.3 + ENERGY) * (1.0 - DONE) * (1.0 - 0.6 * DULL) * (1.0 - 0.6 * WAIT) * body);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec2 c = vec2(-0.42 + 0.4 * k + 0.1 * step(1.5, k), pool - 0.03 - 0.05 * mod(k, 2.0));
    float d = oval(p - c, vec2(0.13 - 0.02 * k, 0.075));
    o = lay(o, mix(uColorA * 0.3, mix(uColorA, uColorB, 0.5), smoothstep(-0.05, 0.08, p.y - c.y)), fill(d) * step(0.5, abs(k - 1.0)) * body);
  }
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
    a: [0.31, 0.388, 0.533],
    b: [0.784, 0.839, 0.925],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.165, 0.373, 0.612],
    b: [0.714, 0.867, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.478, 0.612],
    b: [0.69, 0.973, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.588, 0.337, 0.165],
    b: [1, 0.878, 0.659],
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
 * Waterfall: water pouring over rocks into a pool.
 * The flow follows text speed and becomes a still pool when done.
 */
export class OrbuxWaterfall extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(90deg,var(--orbux-color,#1f5f8a) 28%,var(--orbux-color-2,#c8f4ff) 34% 66%,var(--orbux-color,#1f5f8a) 72%);border-radius:50%;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 1.1;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-waterfall')) {
  customElements.define('orbux-waterfall', OrbuxWaterfall);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-waterfall': OrbuxWaterfall;
  }
}
