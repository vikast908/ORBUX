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

mat2 spin1, spin2, spin3, tip1, tip2, tip3;
float band(vec3 p, float radius) {
  vec2 q = vec2(length(p.xz) - radius, p.y);
  q = abs(q) - vec2(0.022, 0.062);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.012;
}
float map(vec3 p) {
  float d = length(p) - 0.17;
  vec3 a = p; a.yz *= tip1; a.xy *= spin1;
  d = min(d, band(a, 0.86));
  vec3 b = p; b.xy *= tip2; b.yz *= spin2;
  d = min(d, band(b, 0.66));
  vec3 c = p; c.yz *= tip3; c.xy *= spin3;
  d = min(d, band(c, 0.46));
  return d;
}
vec3 room(vec3 d) {
  float up = d.y * 0.5 + 0.5;
  vec3 c = mix(uColorA * 0.22, uColorA, smoothstep(0.15, 0.75, up));
  c = mix(c, vec3(1.0), smoothstep(0.72, 0.8, up) * 0.85);
  c = mix(c, uColorB, smoothstep(0.35, 0.5, d.x) * smoothstep(0.7, 0.55, d.x) * 0.8);
  return mix(c, uColorB * 0.8, smoothstep(0.3, 0.05, up) * 0.7);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  // tool calls: turn in quarter steps, so the rings snap into one plane
  float beat = t * 1.3, held = (floor(beat) + smoothstep(0.0, 0.45, fract(beat))) * 1.5707963;
  vec3 turn = vec3(t * 0.9, t * 1.25 + 1.0, t * 1.7 + 2.0);
  turn = mix(turn, vec3(held, held, held), TOOL);
  turn = mix(turn, vec3(t * 2.4, t * 2.4 + 0.5, t * 2.4 + 1.0), STREAM);
  turn = mix(turn, vec3(0.12, 0.2, 0.3) * sin(t * 0.8), WAIT);
  turn = mix(turn, vec3(0.0), CALM);
  turn += BREAK * 0.4 * sin(vec3(9.0, 13.0, 17.0) * t * 0.4);
  float lean = mix(0.62, 0.42, CALM);
  tip1 = rot(lean); spin1 = rot(turn.x);
  tip2 = rot(mix(0.9, 0.0, CALM)); spin2 = rot(turn.y + CALM * lean);
  tip3 = rot(lean + 0.7 * (1.0 - CALM)); spin3 = rot(turn.z);
  vec3 ro = vec3(p, 1.2);
  float d = 0.0, near = 9.0, go = 0.0;
  bool hit = false;
  for (int i = 0; i < 48; i++) {
    vec3 q = ro - vec3(0.0, 0.0, go);
    d = map(q);
    near = min(near, d);
    if (d < 0.003) { hit = true; break; }
    go += d * 0.92;
    if (go > 2.4) break;
  }
  float core = length(p);
  o = lay(o, uColorB, exp(-core * 4.2) * 0.55 * (0.35 + ENERGY));
  if (hit || near < px) {
    vec3 q = ro - vec3(0.0, 0.0, go);
    vec2 e = vec2(0.004, 0.0);
    vec3 n = normalize(vec3(map(q + e.xyy) - map(q - e.xyy), map(q + e.yxy) - map(q - e.yxy), map(q + e.yyx) - map(q - e.yyx)));
    vec3 c = room(reflect(vec3(0.0, 0.0, -1.0), n));
    c *= 0.72 + 0.4 * (q.z * 0.5 + 0.5);
    float isCore = step(length(q), 0.2);
    c = mix(c, mix(uColorB, vec3(1.0), 0.55 * n.z * (1.0 - DULL)), isCore);
    o = lay(o, c, hit ? 1.0 : smoothstep(px, 0.0, near));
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
    a: [0.416, 0.459, 0.659],
    b: [0.761, 0.792, 0.925],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.42, 0.486, 1],
    b: [1, 0.788, 0.541],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.169, 0.608, 0.878],
    b: [0.643, 1, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.851, 0.541, 0.18],
    b: [1, 0.941, 0.69],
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
 * Gyroscope: nested metal rings around a bright core.
 * They lock into line for each tool call and wobble on error.
 */
export class OrbuxGyroscope extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color-2,#ffd9a0) 0 14%,transparent 16% 40%,var(--orbux-color,#6b7cff) 42% 47%,transparent 49% 60%,var(--orbux-color,#6b7cff) 62% 68%,transparent 70%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 1.0;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-gyroscope')) {
  customElements.define('orbux-gyroscope', OrbuxGyroscope);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-gyroscope': OrbuxGyroscope;
  }
}
