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

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}
vec3 loopAt(float u, float t) {
  vec3 knot = vec3(sin(u) + 2.0 * sin(2.0 * u), cos(u) - 2.0 * cos(2.0 * u), -sin(3.0 * u) * 1.3) * 0.262;
  knot += 0.11 * ENERGY * vec3(sin(5.0 * u + t * 1.3), cos(4.0 * u - t), sin(4.0 * u + t));
  vec3 q = mix(knot, vec3(sin(u), cos(u), 0.0) * 0.72, CALM);
  q = mix(q, vec3(sin(u) * 0.74, cos(u) * 0.74, sin(2.0 * u + t) * 0.3), WAIT);
  q.xz *= rot((sin(t * 0.5) * 0.7 + STREAM * 0.4) * (1.0 - CALM));
  q.yz *= rot(0.35 * cos(t * 0.4) * (1.0 - CALM));
  q.xy *= rot(t * 0.3);
  return q;
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float w = 0.125 - 0.055 * WAIT;
  float best = -9.0, cover = 0.0, at = 0.0, off = 0.0, glow = 9.0;
  float passD = 9.0, passZ = 0.0, passU = 0.0;
  vec3 a = loopAt(0.0, t);
  for (int i = 1; i <= 80; i++) {
    float u = float(i) / 80.0 * 6.2831853;
    vec3 b = loopAt(u, t);
    vec2 d = seg(p, a.xy, b.xy);
    glow = min(glow, d.x);
    float whole = 1.0 - BREAK * step(0.62, fract(u * 1.4324 + 0.2));
    if (d.x < w + px && whole > 0.5) {
      if (d.x < passD) { passD = d.x; passZ = mix(a.z, b.z, d.y); passU = u + (d.y - 1.0) * 0.07854; }
      cover = max(cover, smoothstep(w + px, w - px, d.x));
    }
    if (passD < 9.0 && (d.x >= w + px || whole < 0.5 || i == 80)) {
      float z = passZ + sqrt(max(0.0, w * w - passD * passD));
      if (z > best) { best = z; at = passU; off = passD / w; }
      passD = 9.0;
    }
    a = b;
  }
  o = lay(o, uColorB, exp(-max(glow - w, 0.0) * 11.0) * 0.28 * (0.3 + ENERGY));
  if (cover > 0.0) {
    float round0 = sqrt(max(0.0, 1.0 - min(off * off, 1.0)));
    vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.62) + off * 0.7 + at * 0.32 + t * 0.1));
    vec3 c = mix(uColorA, uColorB, 0.5 + 0.5 * sin(at * 2.0 + t * 0.5));
    c = mix(c, film, 0.28 * (1.0 - CALM * 0.6) * (1.0 - DULL));
    c *= 0.5 + 0.35 * (best + 0.5) + 0.4 * round0;
    float beam = pow(0.5 + 0.5 * sin(at * 3.0 - t * 5.0), 6.0) * STREAM;
    float part = TOOL * step(abs(mod(floor(t * 2.0), 6.0) - floor(at / 1.0472)), 0.5);
    c = mix(c, mix(uColorB, vec3(1.0), 0.6), clamp(beam + part * 0.8, 0.0, 1.0));
    c += vec3(1.0) * smoothstep(0.86, 0.97, sqrt(max(0.0, 1.0 - (off - 0.42) * (off - 0.42) * 5.0))) * 0.42 * (1.0 - 0.7 * DULL);
    o = lay(o, c, cover * mix(0.96, 0.55 + 0.45 * off, WAIT));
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
    a: [0.357, 0.353, 0.659],
    b: [0.718, 0.682, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.416, 0.239, 0.961],
    b: [1, 0.541, 0.784],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.471, 0.878],
    b: [0.361, 0.953, 0.886],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.867, 0.302, 0.063],
    b: [1, 0.788, 0.29],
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
 * Thought Knot: a tangled loop of glass.
 * It twists while thinking and unties into a plain ring when the work is done.
 */
export class OrbuxThoughtKnot extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:conic-gradient(var(--orbux-color,#6a3df5),var(--orbux-color-2,#ff8ac8),var(--orbux-color,#6a3df5));mask:radial-gradient(circle,transparent 42%,#000 44% 66%,transparent 68%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-thought-knot')) {
  customElements.define('orbux-thought-knot', OrbuxThoughtKnot);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-thought-knot': OrbuxThoughtKnot;
  }
}
