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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float grow = fract(t * 0.32) * (1.0 - DONE) * (1.0 - WAIT);
  float shift = floor(t * 0.32);
  float open = mix(1.0, 0.72 + 0.05 * sin(t * 1.4), WAIT);
  // from the outer ring to the innermost, each one a smaller copy
  for (int i = 0; i < 8; i++) {
    float k = float(i), depth = k - grow;
    float size = 1.02 * pow(0.735, depth + mix(1.0, 0.0, DONE)) * open;
    float ringId = k - shift;
    float n = 9.0;
    float a = atan(p.y, p.x) + mod(ringId, 2.0) * 3.14159265 / n + 0.12 * sin(t * 0.4) * (1.0 - DONE) + 0.05 * depth;
    float wedge = 6.2831853 / n;
    float id = floor(a / wedge + 0.5);
    float f = a - id * wedge;
    float h = hash(vec3(mod(id, n), mod(ringId, 17.0), 4.0));
    float drop = BREAK * step(0.52, h);
    vec2 q = vec2(cos(f), sin(f)) * r;
    q.x -= drop * 0.1;
    float s = clamp(q.x / size, 0.0, 1.0);
    // each petal has a smaller frill of its own
    float frill = 0.035 * cos(s * 34.0) * s;
    float w = size * (0.36 * pow(sin(pow(s, 0.8) * 3.0), 0.75) + frill);
    float d = max(abs(q.y) - w, q.x - size);
    float alive = smoothstep(0.0, 0.35, grow + step(0.5, k)) * mix(1.0, 0.2, drop);
    float outer = i == 0 ? 1.0 - grow : 1.0;
    vec3 c = mix(uColorA * 0.55, mix(uColorA, uColorB, 0.35 + 0.65 * smoothstep(0.35, 1.0, s)), smoothstep(0.15, 0.75, s));
    c = mix(c, uColorB, 0.35 * smoothstep(0.55, 1.0, abs(q.y) / max(w, 0.001)));
    c *= 0.82 + 0.25 * (f < 0.0 ? 1.0 : 0.0);
    c = mix(c, vec3(1.0), line(q.y, 0.004) * 0.35 * smoothstep(0.95, 0.4, s));
    float called = TOOL * step(abs(mod(floor(t * 3.0), 6.0) - k), 0.5);
    float wave = STREAM * pow(0.5 + 0.5 * sin(k * 1.4 + t * 5.0), 4.0);
    c = mix(c, mix(uColorB, vec3(1.0), 0.6), clamp(called * 0.75 + wave * 0.6, 0.0, 1.0));
    // a soft shadow lifts each ring off the one behind it
    o.rgb *= 1.0 - 0.45 * smoothstep(0.07, 0.0, d) * outer * alive;
    o = lay(o, c, fill(d) * outer * alive * step(0.0, q.x));
  }
  float eye = length(p);
  o = lay(o, mix(uColorB, vec3(1.0), 0.45), fill(eye - 0.075 * open));
  o = lay(o, uColorB, exp(-eye * 6.0) * (0.35 + 0.5 * DONE) * (1.0 - DULL));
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
    a: [0.392, 0.365, 0.612],
    b: [0.796, 0.769, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.722, 0.137, 0.494],
    b: [1, 0.765, 0.886],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.439, 0.769],
    b: [0.525, 0.961, 0.902],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.784, 0.263, 0.047],
    b: [1, 0.843, 0.416],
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
 * Fractal Bloom: a flower that keeps opening from its own center.
 * Petals drop on error, and it opens fully when the work is done.
 */
export class OrbuxFractalBloom extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-conic-gradient(var(--orbux-color,#c22a8c) 0 20deg,var(--orbux-color-2,#ffc0e0) 20deg 40deg);mask:radial-gradient(circle,#000 62%,transparent 64%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-fractal-bloom')) {
  customElements.define('orbux-fractal-bloom', OrbuxFractalBloom);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fractal-bloom': OrbuxFractalBloom;
  }
}
