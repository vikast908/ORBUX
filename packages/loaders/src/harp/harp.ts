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
  vec2 q = p * rot(-0.22);
  float rad = length(q);
  float inside = smoothstep(0.9 + px, 0.9 - px, rad);
  o = lay(o, uColorA, inside * 0.1);
  for (int i = 0; i < 11; i++) {
    float k = float(i), x = (k - 5.0) * 0.152, h = hash(vec3(k, 1.0, 1.0));
    float half0 = sqrt(max(0.0, 0.81 - x * x));
    float s = clamp(q.y / half0, -1.0, 1.0);
    // each string has its own rhythm: a pluck, then a decay
    float beat = t * (0.55 + 0.35 * h) + h * 7.0;
    float ring = exp(-fract(beat) * 3.4) * step(0.35, hash(vec3(k, floor(beat), 4.0))) * (0.25 + ENERGY * 1.2);
    float turn = fract(t * 0.75 - k / 11.0);
    ring = mix(ring, exp(-turn * 4.5) * 1.2, STREAM);
    ring = mix(ring, step(abs(mod(floor(t * 2.0) * 3.0, 11.0) - k), 0.5) * exp(-fract(t * 2.0) * 2.0) * 1.3, TOOL);
    ring *= (1.0 - 0.9 * WAIT) * (1.0 - CALM);
    float swing = ring * 0.085 * cos(s * 1.5707963);
    float bend = swing * sin(t * 34.0 + k);
    float broken = BREAK * step(abs(k - 6.0), 0.5);
    float curl = broken * (0.24 * sin((1.0 - abs(s)) * 9.0 + t * 2.0) * (1.0 - abs(s)));
    float d = abs(q.x - x - bend - curl);
    float w = 0.0065 + px * 0.35 + 0.004 * (1.0 - k / 10.0);
    float on = inside * (1.0 - broken * step(abs(s), 0.18));
    vec3 c = mix(uColorA, uColorB, clamp(0.25 + k * 0.075 + ring + CALM * 0.3, 0.0, 1.0));
    // the blur of a moving string, then the string itself
    float blur = smoothstep(swing + 0.012 + px, swing * 0.5, abs(q.x - x)) * step(0.004, swing);
    o = lay(o, uColorB, blur * 0.38 * on);
    o = lay(o, uColorB, exp(-abs(q.x - x) * 22.0) * on * clamp(ring + 0.16 + 0.3 * CALM, 0.0, 1.0) * 0.75);
    o = lay(o, mix(c, vec3(1.0), clamp(ring, 0.0, 1.0) * 0.6), smoothstep(w + px, w - px * 0.5, d) * on * (0.75 - 0.3 * WAIT));
    float note = length(q - vec2(x + bend, half0 * 0.5 * sin(k * 2.4))) ;
    o = lay(o, vec3(1.0), smoothstep(0.03 + px, 0.0, note) * clamp(ring, 0.0, 1.0) * (1.0 - BREAK));
  }
  // a turned wooden ring, thicker at the foot
  float thick = 0.032 + 0.026 * smoothstep(0.4, -1.0, q.y);
  float edge = abs(rad - 0.92) / thick;
  float frame = smoothstep(1.0 + px / thick, 1.0 - px / thick, edge);
  float lit = sqrt(max(0.0, 1.0 - min(edge * edge, 1.0)));
  float where0 = 0.5 + 0.5 * dot(q / max(rad, 0.01), normalize(vec2(-0.6, 0.8)));
  vec3 c = mix(uColorA * 0.45, mix(uColorA, uColorB, 0.55), lit * (0.35 + 0.65 * where0));
  c += vec3(1.0) * pow(lit, 8.0) * pow(where0, 5.0) * 0.45 * (1.0 - DULL);
  o = lay(o, c, frame);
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
    a: [0.427, 0.416, 0.573],
    b: [0.796, 0.78, 0.902],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.702, 0.337, 0.102],
    b: [1, 0.875, 0.565],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.471, 0.769],
    b: [0.498, 0.984, 0.894],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.71, 0.184, 0.337],
    b: [1, 0.749, 0.384],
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
 * Harp: strings of light inside a ring, plucked by speech.
 * They sound one after another while streaming, and one breaks on error.
 */
export class OrbuxHarp extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-linear-gradient(90deg,var(--orbux-color-2,#ffd98a) 0 1.5%,transparent 2% 10%);border:3px solid var(--orbux-color,#b0702a);border-radius:50%;box-sizing:border-box;';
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
    // Default the ring to the state's own mid tone: white would vanish on a light page.
    const mid = a.map((value, i) => (value + (b[i] ?? 0)) / 2) as RGB;
    gl.uniform3fv(this.uniform('uProgressColor'), this.cssColorRGB('--orbux-color-progress', mid));
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-harp')) {
  customElements.define('orbux-harp', OrbuxHarp);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-harp': OrbuxHarp;
  }
}
