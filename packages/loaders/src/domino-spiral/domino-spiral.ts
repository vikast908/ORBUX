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
#define DONE (smoothstep(0.4, 1.0, uPose.x) * (1.0 - uPose.w))


// Solid inside a shape, with a one-pixel soft edge.
float fill(float d) {
  float e = 2.5 / min(uRes.x, uRes.y);
  return smoothstep(e, -e, d);
}

// A line of half-width w along the zero of d.
float line(float d, float w) { return fill(abs(d) - w); }

float box(vec2 p, vec2 b, float corner) {
  vec2 d = abs(p) - b + corner;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float n = 56.0, cyc = fract(t * 0.11);
  float front = min(cyc / 0.76, 1.0) * (n + 5.0), back = smoothstep(0.88, 0.99, cyc);
  front = mix(front, (floor(front / 8.0) + 1.0 - pow(1.0 - fract(front / 8.0), 4.0)) * 8.0, TOOL);
  // seen from above; each one leans on the next, so draw from the last to the first
  for (int i = 0; i < 56; i++) {
    float k = n - 1.0 - float(i);
    float a = 2.6 * sqrt(k + 2.0) + 0.5, R = 0.1118 * sqrt(k + 2.0);
    vec2 q = p - vec2(cos(a), sin(a)) * R;
    if (dot(q, q) > 0.11) continue;
    float h = hash(vec3(k, 2.0, 7.0));
    float fall = smoothstep(0.0, 3.0, front - k) * (1.0 - back);
    fall = mix(fall, pow(0.5 + 0.5 * sin(k * 0.34 - t * 4.2), 2.0), STREAM);
    fall = mix(fall, 0.09 + 0.07 * sin(t * 1.8 - k * 0.35), WAIT);
    fall = mix(fall, 1.0, DONE);
    fall = mix(fall, 0.3 + 0.7 * step(0.35, h), BREAK);
    // x runs along the path, y across it
    q *= rot(-a - 1.5707963 + BREAK * 2.6 * (h - 0.5));
    q -= BREAK * 0.09 * vec2(h - 0.5, fract(h * 9.0) - 0.5);
    float ang = fall * 1.32, len = 0.036 * cos(ang) + 0.205 * sin(ang), w = 0.084 * (1.0 + 0.1 * cos(ang));
    float shade = box(q - vec2(len * 0.5 + 0.03, -0.028), vec2(len * 0.5, w), 0.02);
    o = lay(o, uColorA * 0.2, smoothstep(0.045, -0.03, shade) * 0.5);
    float d = box(q - vec2(len * 0.5, 0.0), vec2(len * 0.5, w), 0.012);
    float u = clamp(q.x / len, 0.0, 1.0), face = smoothstep(0.1, 0.5, fall);
    vec3 own = mix(uColorA, uColorB, 0.25 + 0.6 * k / n);
    vec3 c = mix(mix(uColorB, vec3(1.0), 0.3), own * (0.78 + 0.34 * u), face);
    float now = smoothstep(4.5, 0.0, abs(front - k - 2.0)) * (1.0 - WAIT) * (1.0 - DONE) * (1.0 - back) * (1.0 - STREAM) * (1.0 - DULL) * (1.0 - BREAK);
    c = mix(c, mix(uColorB, vec3(1.0), 0.45), max(now, STREAM * fall) * 0.65);
    o = lay(o, c, fill(d));
    o = lay(o, mix(uColorB, vec3(1.0), 0.5), line(d + 0.008, 0.005) * 0.75 * (1.0 - 0.5 * DULL));
    // the line across the middle and a few dots
    float ink = fill(max(abs(q.x - len * 0.5) - 0.005, abs(q.y) - w * 0.72));
    vec2 dot0 = vec2((abs(u - 0.5) - 0.25) * len, abs(q.y) - 0.034 * step(0.5, h));
    ink = max(ink, fill(length(dot0) - 0.014));
    o = lay(o, uColorA * 0.3, ink * face * 0.85);
  }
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
    a: [0.349, 0.376, 0.612],
    b: [0.8, 0.824, 0.949],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.353, 0.247, 0.878],
    b: [1, 0.769, 0.557],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.471, 0.784],
    b: [0.525, 0.973, 0.886],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.251, 0.055],
    b: [1, 0.843, 0.4],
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
 * Domino Spiral: tiny dominoes that topple in a run.
 * They stand and wait, fall in bursts for tool calls, and all lie down when done.
 */
export class OrbuxDominoSpiral extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-conic-gradient(var(--orbux-color-2,#ffd0a0) 0 6deg,transparent 7deg 16deg);mask:radial-gradient(circle,transparent 26%,#000 28% 44%,transparent 46% 58%,#000 60% 70%,transparent 72%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-domino-spiral')) {
  customElements.define('orbux-domino-spiral', OrbuxDominoSpiral);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-domino-spiral': OrbuxDominoSpiral;
  }
}
