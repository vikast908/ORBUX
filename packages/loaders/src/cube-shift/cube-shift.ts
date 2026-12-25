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

const float GAP = 0.3;
vec3 cell;
float phase, turning, which;
float map(vec3 p) {
  // one layer at a time turns a quarter, which puts every cube back on the grid
  vec3 q = which < 0.5 ? p.xyz : which < 1.5 ? p.yzx : p.zxy;
  float layer = floor(q.y / GAP + 0.5);
  float go = step(0.45, hash(vec3(layer, phase, 3.0)));
  q.xz *= rot(turning * go * 1.5707963);
  float loose = BREAK * 0.16;
  q /= 1.0 + loose;
  cell = floor(q / GAP + 0.5);
  float inside = length(cell * GAP);
  vec3 f = q - cell * GAP;
  if (BREAK > 0.02) f.xy *= rot(BREAK * (hash(cell) - 0.5) * 2.6);
  float wave = STREAM * 0.035 * sin(dot(cell, vec3(1.3, 0.9, 0.5)) - uTime * 5.0);
  float size = mix(0.118 + wave - 0.05 * WAIT, 0.143, CALM) - 0.02 * BREAK;
  if (inside > 0.72) return 0.09;
  vec3 b = abs(f) - (size - 0.018);
  return (length(max(b, 0.0)) + min(max(b.x, max(b.y, b.z)), 0.0) - 0.018) * (1.0 + loose);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float beat = t * (0.55 + 0.7 * TOOL);
  phase = floor(beat); which = mod(phase, 3.0);
  turning = smoothstep(0.15, 0.85, fract(beat)) * (1.0 - CALM) * (1.0 - WAIT);
  mat2 yaw = rot(0.6 + t * 0.25), pitch = rot(0.55);
  vec3 ro = vec3(p * 0.98, 1.6), rd = vec3(0.0, 0.0, -1.0);
  ro.yz *= pitch; rd.yz *= pitch; ro.xz *= yaw; rd.xz *= yaw;
  float go = 0.5, near = 9.0;
  bool hit = false;
  for (int i = 0; i < 72; i++) {
    float d = map(ro + rd * go);
    near = min(near, d);
    if (d < 0.0025) { hit = true; break; }
    go += min(d, 0.1) * 0.9;
    if (go > 2.9) break;
  }
  o = lay(o, uColorB, exp(-max(r - 0.55, 0.0) * 6.0) * 0.14 * (0.3 + ENERGY) * (1.0 - DULL));
  if (hit) {
    vec3 q = ro + rd * go;
    vec2 e = vec2(0.003, 0.0);
    map(q);
    vec3 id = cell;
    vec3 n = normalize(vec3(map(q + e.xyy) - map(q - e.xyy), map(q + e.yxy) - map(q - e.yxy), map(q + e.yyx) - map(q - e.yyx)));
    vec3 l = vec3(-0.45, 0.75, 0.6);
    l.yz *= pitch; l.xz *= yaw;
    float light = clamp(dot(n, normalize(l)), 0.0, 1.0);
    float h = hash(id + 2.0);
    vec3 c = mix(uColorA, uColorB, 0.15 + 0.55 * light + 0.3 * (h - 0.5));
    c *= 0.42 + 0.72 * light + 0.15 * smoothstep(0.2, 0.75, length(q));
    float on = TOOL * step(0.8, hash(id + phase)) + ENERGY * 0.7 * step(0.9, fract(h * 9.0 + t * 0.12));
    c = mix(c, mix(uColorB, vec3(1.0), 0.45), clamp(on, 0.0, 1.0) * (1.0 - CALM));
    float fres = pow(1.0 - abs(dot(n, rd)), 3.0);
    c += uColorB * fres * 0.4;
    o = lay(o, c, mix(1.0, 0.75, WAIT));
  }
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
    a: [0.325, 0.361, 0.604],
    b: [0.678, 0.725, 0.925],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.29, 0.271, 0.941],
    b: [0.498, 0.878, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.031, 0.502, 0.812],
    b: [0.373, 0.961, 0.816],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.816, 0.29, 0.055],
    b: [1, 0.8, 0.314],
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
 * Cube Shift: a ball built from small cubes whose layers twist past each other.
 * They scatter on error and lock into one solid when the work is done.
 */
export class OrbuxCubeShift extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:conic-gradient(from 45deg,var(--orbux-color,#4a45f0) 25%,var(--orbux-color-2,#7fe0ff) 0 50%,var(--orbux-color,#4a45f0) 0 75%,var(--orbux-color-2,#7fe0ff) 0) 0 0/25% 25%;border-radius:22%;';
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
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-cube-shift')) {
  customElements.define('orbux-cube-shift', OrbuxCubeShift);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-cube-shift': OrbuxCubeShift;
  }
}
