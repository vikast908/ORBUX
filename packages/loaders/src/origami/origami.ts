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

// One folded sheet: n points, with ridges to the tips and valleys between them.
vec4 sheet(vec4 o, vec2 p, float n, float tip, float valley, float crease, float turn, float tone, float px) {
  vec2 q = p * rot(turn);
  float a = atan(q.y, q.x), rad = length(q);
  float wedge = 3.14159265 / n;
  float k = floor(a / (2.0 * wedge) + 0.5);
  float f = a - k * 2.0 * wedge;
  float side = f < 0.0 ? -1.0 : 1.0;
  vec2 e = vec2(cos(f), abs(sin(f))) * rad;
  vec2 A = vec2(tip, 0.0), B = vec2(cos(wedge), sin(wedge)) * valley;
  vec2 edge = B - A, out0 = normalize(vec2(edge.y, -edge.x));
  float d = dot(e - A, out0);
  // an inner crease splits every point into two more facets
  vec2 C = vec2(crease * tip, 0.0);
  vec2 fold = normalize(B - C);
  float inner = dot(e - C, vec2(fold.y, -fold.x));
  float outerFacet = step(0.0, inner);
  // facet normal, in the paper's own frame, then turned back to the page
  vec2 dir = mix(vec2(-0.35, 0.75 * side), vec2(0.7, 0.6 * side), outerFacet);
  dir *= rot(-(k * 2.0 * wedge) - turn);
  float light = 0.55 + 0.5 * dot(normalize(vec3(dir, 0.75)), normalize(vec3(-0.5, 0.75, 0.35)));
  vec3 c = mix(uColorA, uColorB, clamp(light * 1.15 - 0.2 + tone, 0.0, 1.0));
  c *= 0.62 + 0.45 * light;
  c = mix(c, vec3(1.0), smoothstep(0.88, 1.05, light) * 0.35);
  float line = min(abs(inner), min(e.y, abs(dot(e, vec2(-sin(wedge), cos(wedge))))));
  c *= 1.0 - 0.22 * smoothstep(0.012 + px, 0.0, line);
  c *= 0.97 + 0.06 * noise(vec3(q * 60.0, tone));
  float shape = smoothstep(px, -px, d);
  o = lay(o, uColorA * 0.25, smoothstep(0.09, -0.02, d) * 0.3 * o.a);
  return lay(o, c, shape);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  vec2 q = p;
  float lump = noise(vec3(p * 3.4, 2.0)) - 0.5;
  q += BREAK * 0.5 * vec2(lump, noise(vec3(p * 3.4, 6.0)) - 0.5);
  float beat = t * (0.7 + 0.5 * TOOL), k = floor(beat), move = smoothstep(0.0, 0.5, fract(beat));
  vec2 s = mix(vec2(hash(vec3(k, 1.0, 1.0)), hash(vec3(k, 2.0, 1.0))), vec2(hash(vec3(k + 1.0, 1.0, 1.0)), hash(vec3(k + 1.0, 2.0, 1.0))), move);
  float breathe = 0.5 + 0.5 * sin(t * 2.4);
  float valley = mix(0.44 + 0.42 * s.x, 0.4, CALM), crease = mix(0.3 + 0.45 * s.y, 0.42, CALM);
  valley = mix(valley, 0.38 + 0.36 * breathe, STREAM);
  valley = mix(valley, 0.84, WAIT); crease = mix(crease, 0.62, WAIT);
  float turn = mix(t * 0.25 + (k + move) * 0.7854 * TOOL, 0.3927 * 0.0 + 1.5708, CALM);
  float tip = mix(0.88, 0.95, CALM);
  o = sheet(o, q, 8.0, tip, max(valley - 0.04, 0.3), crease * 0.9, turn + 0.3927, -0.22, px);
  o = sheet(o, q, 8.0, tip * mix(0.8, 0.78, CALM), valley * 0.74, crease, turn, 0.06, px);
  o = sheet(o, q, 4.0, tip * 0.46, max(valley * 0.36, 0.16), 0.5, turn + 0.3927 - (1.0 - CALM) * t * 0.2, 0.2, px);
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
    a: [0.478, 0.455, 0.6],
    b: [0.863, 0.847, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.886, 0.251, 0.431],
    b: [1, 0.839, 0.749],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.059, 0.525, 0.8],
    b: [0.722, 0.984, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.851, 0.353, 0.071],
    b: [1, 0.89, 0.58],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.4, 0.502, 0.675],
    b: [0.835, 0.89, 0.969],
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
 * Origami: folded paper that refolds itself for each step.
 * It crumples on error and opens into a star when the work is done.
 */
export class OrbuxOrigami extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:conic-gradient(from 22deg,var(--orbux-color,#f0567a) 0 25%,var(--orbux-color-2,#ffd1b8) 0 50%,var(--orbux-color,#f0567a) 0 75%,var(--orbux-color-2,#ffd1b8) 0);clip-path:polygon(50% 4%,62% 38%,96% 50%,62% 62%,50% 96%,38% 62%,4% 50%,38% 38%);';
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
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-origami')) {
  customElements.define('orbux-origami', OrbuxOrigami);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-origami': OrbuxOrigami;
  }
}
