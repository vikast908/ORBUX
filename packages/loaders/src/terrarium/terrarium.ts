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

// A clear shell in front of everything: a tinted rim and one window reflection.
vec4 glass(vec4 o, vec2 p, float px) {
  float r = length(p), body = smoothstep(1.0 + px, 1.0 - px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.45 * p.y), (pow(1.0 - z, 2.6) * 0.75 + 0.04) * body);
  vec2 k = (p - vec2(-0.45, 0.53)) * rot(-0.72);
  float shine = smoothstep(0.22, 0.14, abs(k.x)) * smoothstep(0.09, 0.04, abs(k.y + k.x * k.x * 1.1));
  return lay(o, vec3(1.0), shine * 0.5 * body * (1.0 - 0.6 * DULL));
}
vec2 stemAt(float s, float t, float grow) {
  float sway = 0.045 * sin(t * 1.3 + s * 1.8) * (1.0 - CALM);
  float x = 0.08 * sin(s * 4.2) * s + sway * s + BREAK * 0.62 * s * s;
  float y = s * grow * 1.12 - BREAK * 0.62 * s * s * grow;
  return vec2(x, -0.52 + y);
}
vec4 leaf(vec4 o, vec2 p, vec2 at, float dir, float size, float tone, float px) {
  vec2 q = (p - at) * rot(dir);
  float s = clamp(q.x / max(size, 0.01), 0.0, 1.0);
  q.y += 0.22 * size * s * s;
  float w = size * 0.23 * sin(pow(s, 0.75) * 3.14159265);
  float shape = smoothstep(px, -px, abs(q.y) - w) * step(0.0, q.x) * step(q.x, size);
  vec3 c = mix(uColorA * 0.62, uColorB, clamp(tone + 0.42 * s + (q.y > 0.0 ? 0.22 : -0.06), 0.0, 1.0));
  c = mix(c, uColorB, smoothstep(0.008 + px, 0.0, abs(q.y)) * 0.6);
  return lay(o, c, shape * step(0.012, size));
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = smoothstep(1.0 + px, 1.0 - px, r);
  float grow = uProgress >= 0.0 ? 0.2 + 0.8 * uProgress : 0.62 + 0.3 * sin(t * 0.55);
  grow = uProgress >= 0.0 ? grow : mix(grow, 0.95, STREAM * 0.8);
  grow = mix(grow, uProgress >= 0.0 ? grow : 0.74, WAIT);
  grow = mix(grow, 1.0, CALM * (1.0 - DULL));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.35 * p.y), body * 0.14);
  o = lay(o, uColorB, exp(-length(p - vec2(0.0, 0.1)) * 2.6) * 0.34 * body * (0.4 + ENERGY));
  // stem, drawn from its nearest height
  float d = 9.0;
  vec2 was = stemAt(0.0, t, grow);
  for (int i = 1; i <= 14; i++) {
    vec2 now0 = stemAt(float(i) / 14.0, t, grow);
    vec2 a = p - was, b = now0 - was;
    d = min(d, length(a - b * clamp(dot(a, b) / max(dot(b, b), 1e-5), 0.0, 1.0)) - mix(0.022, 0.01, float(i) / 14.0));
    was = now0;
  }
  o = lay(o, mix(uColorA * 0.7, uColorB, 0.3), smoothstep(px, -px, d) * body);
  for (int i = 0; i < 7; i++) {
    float k = float(i), s = 0.2 + k * 0.118, side = mod(k, 2.0) * 2.0 - 1.0;
    // a leaf opens once the stem has passed it
    float age = clamp((grow - s * 0.92) * 3.4, 0.0, 1.0);
    float size = (0.44 - 0.038 * k) * age;
    float up = 0.3 + 0.05 * k + 0.1 * sin(t * 1.5 + k) * (1.0 - CALM) - BREAK * 1.45;
    float dir = side > 0.0 ? up : 3.14159265 - up;
    float called = TOOL * step(abs(mod(floor(t * 2.0), 7.0) - k), 0.5);
    o = mix(o, leaf(o, p, stemAt(s, t, grow), dir, size, 0.16 + 0.04 * k + called * 0.6, px), body);
  }
  // the flower
  float bloom = smoothstep(0.4, 1.0, CALM) * (1.0 - DULL);
  vec2 f = p - stemAt(1.0, t, grow);
  float bud = smoothstep(0.052 + px, 0.052 - px, length(f * vec2(1.25, 0.9))) * step(0.6, grow);
  o = lay(o, mix(uColorA, uColorB, 0.75), bud * body * (1.0 - bloom));
  float a = atan(f.y, f.x), petal = 0.17 + 0.075 * cos(a * 6.0);
  for (int i = 0; i < 2; i++) {
    float k = float(i), edge = (0.19 - 0.06 * k + 0.075 * cos(a * 6.0 + k * 3.14159265)) * bloom;
    float on = smoothstep(px, -px, length(f) - edge) * step(0.02, bloom);
    o = lay(o, mix(vec3(1.0, 0.45, 0.68), vec3(1.0, 0.86, 0.92), clamp(length(f) * 5.0 * (0.7 + 0.5 * k), 0.0, 1.0)), on * body);
  }
  o = lay(o, vec3(1.0, 0.83, 0.3), smoothstep(0.055 + px, 0.055 - px, length(f)) * bloom * body);
  // waiting: a dewdrop gathers at the tip and falls
  float fall = fract(t * 0.42);
  vec2 dew = stemAt(0.62, t, grow) + vec2(0.33, 0.1 - smoothstep(0.55, 1.0, fall) * 0.62);
  float drop = smoothstep(0.03 + px, 0.03 - px, length((p - dew) * vec2(1.15, 0.9))) * smoothstep(0.0, 0.3, fall);
  o = lay(o, vec3(0.8, 0.93, 1.0), drop * WAIT * body * step(-0.55, dew.y));
  // soil in two layers, with pebbles
  float top = -0.52 + 0.035 * sin(p.x * 6.0 + 1.0) + 0.02 * sin(p.x * 13.0);
  float soil = smoothstep(px, -px, p.y - top);
  vec3 dirt = mix(vec3(0.27, 0.17, 0.12), vec3(0.47, 0.32, 0.22), noise(vec3(p * 13.0, 1.0)));
  dirt = mix(dirt, vec3(0.72, 0.66, 0.58) * (0.72 + 0.5 * noise(vec3(p * 17.0, 4.0))), smoothstep(-0.72, -0.75, p.y));
  dirt = mix(dirt, mix(uColorA, uColorB, 0.35), smoothstep(0.045, 0.0, top - p.y + 0.012 * noise(vec3(p * 40.0, 2.0))));
  dirt = mix(dirt, vec3(dot(dirt, vec3(0.33))), DULL);
  o = lay(o, dirt, soil * body);
  o.a *= body;
  o = glass(o, p, px);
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
    a: [0.31, 0.498, 0.384],
    b: [0.761, 0.863, 0.667],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.137, 0.573, 0.29],
    b: [0.784, 0.961, 0.486],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.047, 0.561, 0.486],
    b: [0.698, 1, 0.69],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.435, 0.561, 0.071],
    b: [1, 0.894, 0.361],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.298, 0.51, 0.518],
    b: [0.769, 0.902, 0.831],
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
    a: [0.549, 0.29, 0.118],
    b: [0.878, 0.627, 0.29],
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
 * Terrarium: a tiny plant under glass that grows with `progress`.
 * It blooms when the work is done and wilts on error.
 */
export class OrbuxTerrarium extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(ellipse 30% 46% at 50% 48%,var(--orbux-color-2,#c9ff9a),var(--orbux-color,#2f9a4a) 70%,transparent 74%),linear-gradient(transparent 74%,#6b4a33 75%);border-radius:50%;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 0.7;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-terrarium')) {
  customElements.define('orbux-terrarium', OrbuxTerrarium);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-terrarium': OrbuxTerrarium;
  }
}
