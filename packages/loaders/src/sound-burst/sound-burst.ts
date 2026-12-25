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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float count = mix(30.0, 52.0, smoothstep(80.0, 280.0, uRes.y));
  count = floor(count * 0.5) * 2.0;
  float a = atan(p.x, p.y) / 6.2831853 + 0.5;
  float id = floor(a * count), off = (fract(a * count) - 0.5) / count * 6.2831853 * r;
  // mirrored left and right, the way a voice meter is
  float s = abs(id + 0.5 - count * 0.5) / (count * 0.5);
  float level = noise(vec3(s * 6.0, t * 2.4, 1.0)) * 0.6 + noise(vec3(s * 15.0, t * 4.2, 5.0)) * 0.5;
  level = pow(level, 1.5) * (0.35 + 1.5 * ENERGY);
  level = mix(level, 0.25 + 0.65 * pow(0.5 + 0.5 * sin(s * 12.0 - t * 6.0), 2.0) * (0.6 + 0.5 * noise(vec3(s * 20.0, t * 5.0, 3.0))), STREAM);
  level = mix(level, 0.06 + 0.2 * exp(-pow((s - 0.5 - 0.5 * sin(t * 0.9)) * 5.0, 2.0)), WAIT);
  level = mix(level, 0.36, CALM);
  level = mix(level, step(0.45, hash(vec3(id, floor(t * 10.0), 2.0))) * 0.85 + 0.05, BREAK);
  level = mix(level, level * 0.15, DULL);
  float start = 0.47, top = start + 0.03 + clamp(level, 0.0, 1.0) * 0.45;
  float w = 6.2831853 * start / count * 0.33;
  float end0 = max(start - r, r - top);
  float bar = smoothstep(px, -px, length(vec2(max(abs(off) - w * 0.2, 0.0), max(end0 + w * 0.8, 0.0))) - w * 0.8);
  float blocks = step(0.24, fract((r - start) / 0.062));
  bar *= mix(1.0, blocks, TOOL);
  float up = clamp((r - start) / 0.48, 0.0, 1.0);
  o = lay(o, mix(uColorA, uColorB, up), exp(-max(r - start, 0.0) * 6.0) * 0.34 * (0.3 + ENERGY + STREAM * 0.3));
  o = lay(o, mix(mix(uColorA, uColorB, up * 1.3), vec3(1.0), smoothstep(0.75, 1.0, up) * 0.4), bar * step(start - 0.02, r));
  // the ball
  vec2 q = p / (0.40 + 0.035 * level * (1.0 - CALM) + 0.02 * ENERGY * sin(t * 6.0));
  float rad = length(q), z = sqrt(max(0.0, 1.0 - min(rad * rad, 1.0)));
  float ball = smoothstep(1.0 + px * 2.5, 1.0 - px * 2.5, rad);
  float swirl = noise(vec3(q * 1.7, t * 0.7)) ;
  vec3 c = mix(uColorA, uColorB, smoothstep(-0.9, 0.9, q.y + 0.5 * sin(q.x * 2.0 + t) + (swirl - 0.5) * 0.7));
  c = mix(c, vec3(1.0), pow(max(dot(vec3(q, z), normalize(vec3(-0.45, 0.65, 0.6))), 0.0), 12.0) * 0.6 * (1.0 - 0.6 * DULL));
  c *= 0.72 + 0.4 * z;
  c += pow(1.0 - z, 3.0) * uColorB * 0.5;
  o = lay(o, c, ball);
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
    a: [0.4, 0.38, 0.612],
    b: [0.753, 0.725, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.851, 0.184, 0.525],
    b: [1, 0.702, 0.42],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.525, 0.871],
    b: [0.329, 0.965, 0.831],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.863, 0.29, 0.039],
    b: [1, 0.816, 0.275],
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
 * Sound Burst: bars rising from a glowing ball in time with the volume.
 * They stack into blocks for tool calls and even out when the work is done.
 */
export class OrbuxSoundBurst extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color-2,#ffb06b) 0 34%,transparent 36%),repeating-conic-gradient(var(--orbux-color,#e23f8c) 0 5deg,transparent 5deg 10deg);mask:radial-gradient(circle,#000 62%,transparent 64%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-sound-burst')) {
  customElements.define('orbux-sound-burst', OrbuxSoundBurst);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-sound-burst': OrbuxSoundBurst;
  }
}
