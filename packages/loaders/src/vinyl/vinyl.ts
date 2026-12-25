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
  float body = smoothstep(1.0 + px, 1.0 - px, r);
  float spin = t * 2.1;
  // error: the needle jumps back and the same moment plays again
  spin = mix(spin, mod(t * 2.1, 0.7) + floor(t * 5.0) * 0.21, BREAK);
  spin *= 1.0 - CALM;
  float a = atan(p.y, p.x);
  float ripple = sin(a * 7.0 - t * 5.0) * 0.5 + sin(a * 13.0 + t * 7.0) * 0.3 + sin(a * 4.0 + t * 3.0) * 0.4;
  float voice = (0.35 * ENERGY + 0.9 * STREAM) * (1.0 - WAIT) * (1.0 - CALM);
  float rad = r + ripple * 0.014 * voice * smoothstep(0.36, 0.6, r);
  float groove = 0.5 + 0.5 * sin(rad * mix(95.0, 190.0, smoothstep(120.0, 420.0, uRes.y)));
  float track = floor((rad - 0.38) / 0.145), inTrack = fract((rad - 0.38) / 0.145);
  float quiet = smoothstep(0.06, 0.02, min(inTrack, 1.0 - inTrack)) * step(0.38, rad) * step(rad, 0.95);
  // light caught by the grooves: two bright fans with a rainbow edge
  float fan = pow(abs(cos(a - 0.85 + 0.05 * sin(t * 0.7))), 9.0) + 0.45 * pow(abs(cos(a - 2.35)), 22.0);
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.67) + rad * 1.5 + a * 0.4));
  vec3 c = vec3(0.028, 0.028, 0.045) + uColorA * 0.09;
  c += fan * mix(mix(uColorA, uColorB, 0.55), film, 0.35 * (1.0 - DULL)) * (0.35 + 0.65 * groove) * (0.85 - 0.35 * WAIT);
  c += groove * uColorA * 0.13;
  float wave = voice * smoothstep(0.35, 1.0, ripple) * 0.75;
  c = mix(c, uColorB, wave * groove * step(0.38, rad));
  float called = TOOL * step(abs(track - (3.0 - mod(floor(t * 1.6), 4.0))), 0.5) * step(0.38, rad);
  c = mix(c, uColorB, called * (0.35 + 0.45 * groove));
  c *= 1.0 - 0.6 * quiet;
  c = mix(c, uColorB, CALM * 0.3 * groove * (1.0 - DULL));
  float scratch = smoothstep(0.02 + px, 0.0, abs(p.x * 0.8 + p.y * 0.6 - 0.32 - 0.12 * p.x * p.x)) * step(0.38, r);
  c = mix(c, vec3(1.0), scratch * BREAK * 0.9);
  // label
  vec2 q = p * rot(spin);
  float label = smoothstep(0.34 + px, 0.34 - px, r);
  float la = atan(q.y, q.x);
  vec3 paper = mix(uColorA, uColorB, 0.62 + 0.38 * step(0.0, sin(la)) * step(0.13, r));
  paper = mix(paper, uColorA * 0.6, smoothstep(0.012 + px, 0.0, abs(r - 0.27)) * 0.7);
  paper = mix(paper, uColorA * 0.45, step(abs(q.y - 0.17), 0.018) * step(abs(q.x), 0.11));
  c = mix(c, paper, label);
  c = mix(c, vec3(0.03), smoothstep(0.035 + px, 0.035 - px, r));
  c += smoothstep(0.03, 0.0, abs(r - 0.985)) * mix(uColorA, uColorB, 0.5) * 0.7;
  o = lay(o, c, body);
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
    a: [0.353, 0.369, 0.533],
    b: [0.737, 0.761, 0.886],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.541, 0.247, 0.941],
    b: [1, 0.604, 0.471],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.055, 0.525, 0.831],
    b: [0.435, 0.969, 0.863],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.839, 0.282, 0.059],
    b: [1, 0.796, 0.302],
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
 * Vinyl: a shining record whose grooves ripple with speech.
 * Tracks light in turn for tool calls, and it skips on error.
 */
export class OrbuxVinyl extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color-2,#ff9a6b) 0 24%,transparent 25%),repeating-radial-gradient(circle,#0c0c12 0 2%,#23232e 2% 4%);border-radius:50%;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 0.9;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-vinyl')) {
  customElements.define('orbux-vinyl', OrbuxVinyl);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-vinyl': OrbuxVinyl;
  }
}
