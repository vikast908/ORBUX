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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float gather = smoothstep(0.4, 1.0, CALM);
  vec2 q = p * rot(0.42) * 0.84;
  q.y /= mix(0.56, 0.95, gather);
  q *= mix(1.0, 2.5, gather);
  q += BREAK * 0.22 * (vec2(noise(vec3(q * 3.0, 1.0)), noise(vec3(q * 3.0, 5.0))) - 0.5) * 2.0;
  float rad = length(q), ang = atan(q.y, q.x);
  float wind = 2.0 * ang + 5.2 * log(rad + 0.09) + t * (0.9 + STREAM * 1.6);
  float arm = pow(0.5 + 0.5 * cos(wind), 1.6);
  vec2 g = q * rot(-t * 0.42 - 0.6 / (rad + 0.45));
  float dust = noise(vec3(g * 4.0, 2.0)) * 0.6 + noise(vec3(g * 9.0, 7.0)) * 0.4;
  float disc = smoothstep(0.93, 0.25, rad) * smoothstep(0.0, 0.2, rad + 0.1 - WAIT * 0.4);
  float gas = arm * disc * (0.45 + 1.3 * dust) * (0.75 + 0.6 * ENERGY);
  gas = mix(gas, gas * (0.25 + 1.8 * smoothstep(0.55, 0.75, noise(vec3(g * 2.4, floor(t * 1.5))))), TOOL);
  vec3 c = mix(uColorA, uColorB, smoothstep(0.75, 0.15, rad) * 0.7 + 0.45 * dust * arm);
  o = lay(o, c, gas * 1.15);
  // two sizes of star, brighter where the arms are
  for (int i = 0; i < 3; i++) {
    float k = float(i), scale = 13.0 + k * 9.0;
    vec2 cell = floor(g * scale), f = fract(g * scale) - 0.5;
    float h = hash(vec3(cell, k)), h2 = hash(vec3(cell, k + 9.0));
    vec2 at = (vec2(h, h2) - 0.5) * 0.6;
    float size = (0.12 + 0.2 * h2) * (1.0 + k * 0.25);
    float star = smoothstep(size, 0.0, length(f - at)) * step(0.35, h);
    star *= (0.25 + 0.9 * arm) * disc * (0.65 + 0.35 * sin(t * 3.0 + h * 30.0));
    o = lay(o, mix(uColorB, vec3(1.0), 0.35 + 0.5 * h), star);
  }
  // the core; when done it is all that remains
  float cr = length(p);
  float core = exp(-cr * cr * mix(42.0, 22.0, gather)) * (1.0 - 0.85 * WAIT);
  o = lay(o, uColorB, exp(-cr * 4.2) * (0.5 + 0.35 * gather) * (1.0 - 0.7 * WAIT));
  o = lay(o, uColorA, exp(-cr * cr * 7.0) * 0.8 * gather * (1.0 - DULL));
  float flare = exp(-abs(p.x) * 42.0) * exp(-abs(p.y) * 3.4) + exp(-abs(p.y) * 42.0) * exp(-abs(p.x) * 3.4);
  o = lay(o, mix(uColorB, vec3(1.0), 0.5), flare * gather * 0.9 * (1.0 - DULL));
  o = lay(o, mix(uColorB, vec3(1.0), 0.75 * (1.0 - DULL)), core * 1.2);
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
    a: [0.278, 0.282, 0.612],
    b: [0.69, 0.643, 0.91],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.353, 0.239, 0.941],
    b: [1, 0.624, 0.863],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.071, 0.4, 0.878],
    b: [0.4, 0.941, 1],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.722, 0.216, 0.102],
    b: [1, 0.761, 0.353],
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
 * Galaxy: a tilted spiral of tiny stars around a bright core.
 * It pours inward while streaming and gathers into one star when done.
 */
export class OrbuxGalaxy extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(ellipse 100% 46% at center,#fff,var(--orbux-color-2,#ffb3e6) 14%,var(--orbux-color,#5a3df0) 45%,transparent 70%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.3 + (this.#now[6] ?? 0) * 0.8;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-galaxy')) {
  customElements.define('orbux-galaxy', OrbuxGalaxy);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-galaxy': OrbuxGalaxy;
  }
}
