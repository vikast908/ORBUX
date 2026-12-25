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
  float rate = t * (2.2 + STREAM * 1.6);
  float beat = sin(rate), squeeze = 0.5 + 0.5 * beat;
  float power = (0.35 + 0.65 * ENERGY) * (1.0 - 0.75 * CALM);
  vec2 q = p * 0.86 - vec2(0.05 * sin(t * 0.6), 0.17 + 0.05 * power * cos(rate - 0.6));
  q *= rot(0.12 * sin(t * 0.5) * (1.0 - CALM));
  float wide = 0.6 - 0.1 * squeeze * power, tall = 0.5 + 0.09 * squeeze * power;
  float hem = -0.12 + 0.03 * cos(q.x * 26.0) * smoothstep(0.1, 0.5, abs(q.x)) - 0.25 * q.x * q.x;
  // tentacles first: they hang behind the bell
  float below = hem - q.y;
  for (int i = 0; i < 9; i++) {
    float k = float(i), u = (k - 4.0) / 4.0, h = hash(vec3(k, 3.0, 1.0));
    float len = 0.62 + 0.28 * h;
    float s = clamp(below / len, 0.0, 1.0);
    float x = u * wide * 0.86 * (1.0 - 0.3 * s * (1.0 - STREAM * 0.5));
    x += s * 0.1 * sin(below * 8.0 - t * 2.6 + k * 1.3) * (1.0 - 0.6 * STREAM);
    x += BREAK * s * 0.24 * sin(below * 21.0 + k * 2.4 + t * 3.0);
    float w = mix(0.016, 0.003, s) + px * 0.35;
    float on = step(0.0, below) * smoothstep(1.0, 0.7, below / len);
    float d = abs(q.x - x);
    float bead = 0.5 + 0.5 * sin(below * 24.0 - t * 5.0 + k);
    o = lay(o, uColorA, exp(-d * 34.0) * 0.2 * on);
    o = lay(o, mix(uColorA, uColorB, 0.35 + 0.65 * bead), smoothstep(w + px, w - px, d) * on * (0.55 + 0.45 * bead));
  }
  // frilled arms in the middle
  for (int i = 0; i < 3; i++) {
    float k = float(i) - 1.0, s = clamp(below / 0.52, 0.0, 1.0);
    float x = k * 0.13 + s * 0.09 * sin(below * 6.0 - t * 2.0 + k * 2.0);
    float w = 0.06 * (1.0 - s) * (0.75 + 0.35 * sin(below * 40.0 + k * 2.0 + t * 2.0)) + 0.008;
    float on = step(-0.12, below) * smoothstep(1.0, 0.8, below / 0.52);
    o = lay(o, mix(uColorB, vec3(1.0), 0.3), smoothstep(w + 0.02, w - 0.02, abs(q.x - x)) * on * 0.5);
  }
  // the bell
  vec2 b = vec2(q.x / wide, (q.y + 0.12) / tall);
  float rad = length(b);
  float dome = smoothstep(1.0 + px * 2.0, 1.0 - px * 2.0, rad) * smoothstep(-px, px, q.y - hem);
  float z = sqrt(max(0.0, 1.0 - min(rad * rad, 1.0)));
  float ribs = pow(0.5 + 0.5 * cos(asin(clamp(b.x / max(sqrt(1.0 - min(b.y * b.y, 0.99)), 0.1), -1.0, 1.0)) * 14.0), 5.0);
  o = lay(o, uColorB, exp(-max(rad - 1.0, 0.0) * 6.5) * 0.24 * (0.4 + ENERGY) * smoothstep(-0.35, 0.05, q.y - hem));
  vec3 c = mix(uColorA, uColorB, 0.25 + 0.6 * pow(1.0 - z, 1.3) + 0.2 * b.y);
  o = lay(o, c, dome * (0.36 + 0.5 * pow(1.0 - z, 1.4)));
  o = lay(o, mix(uColorB, vec3(1.0), 0.25), dome * ribs * 0.4 * smoothstep(1.0, 0.45, rad));
  // glowing organs, beating with it
  float heart = 0.0;
  for (int i = 0; i < 4; i++) {
    float k = float(i) - 1.5;
    vec2 d = (b - vec2(k * 0.27, 0.36 - 0.06 * k * k)) / vec2(0.115, 0.17);
    heart = max(heart, smoothstep(1.0, 0.35, abs(length(d) - 0.45) * 1.7));
  }
  o = lay(o, mix(uColorB, vec3(1.0), 0.65 * (1.0 - DULL)), heart * dome * (0.45 + 0.55 * squeeze * power + 0.4 * CALM) * (1.0 - 0.5 * WAIT));
  float lights = step(0.6, 0.5 + 0.5 * cos(b.x * 22.0)) * smoothstep(0.045, 0.01, abs(q.y - hem - 0.03)) * dome;
  float chase = mix(0.4, step(0.6, fract(b.x * 0.9 - t * 1.4)), max(TOOL, STREAM * 0.6));
  o = lay(o, mix(uColorB, vec3(1.0), 0.6), lights * chase);
  float shine = smoothstep(0.16, 0.05, length((b - vec2(-0.42, 0.62)) * rot(-0.7) * vec2(0.6, 1.6)));
  o = lay(o, vec3(1.0), shine * 0.6 * dome * (1.0 - 0.6 * DULL));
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
    a: [0.361, 0.384, 0.675],
    b: [0.737, 0.722, 0.941],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.416, 0.271, 0.941],
    b: [1, 0.604, 0.878],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.043, 0.498, 0.863],
    b: [0.435, 0.98, 0.902],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.847, 0.314, 0.102],
    b: [1, 0.812, 0.416],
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
 * Jellyfish: a soft glowing creature that pulses with the voice.
 * It swims while streaming, drifts while waiting, and tangles on error.
 */
export class OrbuxJellyfish extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(ellipse 62% 48% at 50% 36%,#fff,var(--orbux-color-2,#ff9ae0) 40%,var(--orbux-color,#6a45f0) 78%,transparent 82%);';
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
    // Default the ring to the state's own mid tone: white would vanish on a light page.
    const mid = a.map((value, i) => (value + (b[i] ?? 0)) / 2) as RGB;
    gl.uniform3fv(this.uniform('uProgressColor'), this.cssColorRGB('--orbux-color-progress', mid));
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-jellyfish')) {
  customElements.define('orbux-jellyfish', OrbuxJellyfish);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-jellyfish': OrbuxJellyfish;
  }
}
