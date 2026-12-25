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

float folds(vec2 p, float t) {
  // done: everything resolves into slow concentric rings
  vec2 q = p * (1.15 + uPose.y * 1.6);
  q = mix(q, vec2(q.x * 0.35 - t * 0.9, q.y * 2.1), uMove.y);  // streaming combs it sideways
  float reach = (0.75 + 0.45 * uMove.x) * (1.0 - 0.6 * uMove.y);
  for (int i = 1; i < 5; i++) {
    float k = float(i);
    q += reach / k * vec2(sin(k * q.y * 1.5 + t * 0.55 + k * 1.7), cos(k * q.x * 1.4 - t * 0.45 + k * 2.3));
  }
  float h = 0.5 + 0.5 * sin(q.x * 1.6 + q.y * 1.3);
  float rings = 0.5 + 0.5 * sin(length(p) * 8.0 - t * 1.6);
  return mix(h, rings, uPose.x * 0.85);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.88 / (1.0 + uPose.z * 0.025 * sin(t * 1.5));
  // error: the body cracks into shards that slide against each other
  vec2 crack = p * rot(0.7);
  float shard = floor(crack.x * 2.6 + 0.35 * sin(crack.y * 3.0));
  p += uPose.y * vec2(-0.644, 0.765) * (mod(shard, 2.0) * 2.0 - 1.0) * 0.055;
  float r = length(p);
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec2 q = p * (1.0 + 0.42 * (1.0 - z));  // the lens bends the field at its edge
  vec3 hot = mix(uColorB, vec3(1.0, 0.95, 0.88), 0.7);

  float h = folds(q, t);
  float e = 0.02;
  vec2 slope = vec2(folds(q + vec2(e, 0.0), t), folds(q + vec2(0.0, e), t)) - h;
  // tool calls: the silk quantises into stepped terraces with lit edges
  float steps = h * 6.0 - t * 0.5;
  // measure to the step in pixels, so the edge stays one even line on any slope
  float toStep = 0.5 - abs(fract(steps) - 0.5);
  float edge = 1.0 - smoothstep(0.6, 2.2, toStep / (length(slope) / e * 6.0 * px * 0.5 + 0.004));
  h = mix(h, clamp((floor(steps) + t * 0.5) / 6.0 + 0.08, 0.0, 1.0), uMove.z * 0.8);

  vec3 n = normalize(vec3(-slope / e * 0.42, 1.0));
  float lit = clamp(dot(n, normalize(vec3(-0.5, 0.65, 0.6))), 0.0, 1.0);
  float sheen = pow(clamp(dot(reflect(vec3(0.0, 0.0, -1.0), n), normalize(vec3(-0.4, 0.55, 0.75))), 0.0, 1.0), 14.0);
  vec3 col = mix(uColorA * 0.22, uColorA, smoothstep(0.02, 0.5, h));
  col = mix(col, uColorB, smoothstep(0.42, 0.9, h));
  col *= 0.42 + 0.95 * lit;
  col += sheen * hot * (0.3 + 0.35 * uMove.x) * (1.0 - uPose.w);
  col += edge * uMove.z * hot * 0.55;
  col *= 0.55 + 0.45 * z;
  col += pow(1.0 - z, 3.5) * uColorB * 0.7;
  col /= 1.0 + dot(col, vec3(0.3, 0.59, 0.11)) * 0.22;

  float alpha = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
  // waiting: the field parts and holds an opening
  float gap = 0.4 + 0.05 * sin(t * 1.5) + 0.05 * (folds(p * 0.7, t) - 0.5);
  alpha *= mix(1.0, smoothstep(gap - px, gap + px * 2.0, r), uMove.w);
  col += uMove.w * hot * 0.5 * exp(-abs(r - gap) * 16.0);
  gl_FragColor = vec4(pow(max(col, 0.0), vec3(0.88)), alpha);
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
    a: [0.184, 0.165, 0.471],
    b: [0.427, 0.42, 0.722],
    move: [0.1, 0, 0, 0],
    pose: [0.35, 0, 0.6, 0],
  },
  thinking: {
    a: [0.29, 0.169, 0.878],
    b: [1, 0.478, 0.765],
    move: [0.5, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.043, 0.341, 0.816],
    b: [0.302, 0.941, 0.878],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.71, 0.255, 0.047],
    b: [1, 0.757, 0.302],
    move: [0.35, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.239, 0.31, 0.471],
    b: [0.663, 0.749, 0.902],
    move: [0.15, 0, 0, 1],
    pose: [0.2, 0, 1, 0],
  },
  done: {
    a: [0.043, 0.478, 0.294],
    b: [0.518, 0.941, 0.643],
    move: [0.2, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: { a: [0.639, 0.059, 0.141], b: [1, 0.541, 0.302], move: [1, 0, 0, 0], pose: [0, 1, 0, 0] },
  cancelled: {
    a: [0.329, 0.337, 0.369],
    b: [0.639, 0.647, 0.678],
    move: [0.1, 0, 0, 0],
    pose: [0.6, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Plasma Field: a lens over folding, silk-like plasma. The folds are a lit height
 * field, so state reads in their shape: combed, terraced, parted, or shredded.
 */
export class OrbuxPlasmaField extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color-2,#ff7ac3),var(--orbux-color,#4a2be0) 72%,transparent 74%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-plasma-field')) {
  customElements.define('orbux-plasma-field', OrbuxPlasmaField);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-plasma-field': OrbuxPlasmaField;
  }
}
