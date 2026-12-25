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

float box(vec2 p, vec2 b, float corner) {
  vec2 d = abs(p) - b + corner;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner;
}

// Close enough to an ellipse's distance for soft edges.
float oval(vec2 p, vec2 b) {
  p += 0.00001;
  float k = length(p / b);
  return k * (k - 1.0) / length(p / (b * b));
}

vec2 route(float u) { return vec2(0.7 * sin(u), 0.46 * sin(u * 2.0) + 0.1 * cos(u)); }
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float now = t * 1.15;
  float shade = 0.0, thick = 0.0, bright = 0.0;
  for (int i = 1; i < 46; i++) {
    float k = float(i), u = now - k * 0.118 - 0.13;
    float age = k / 46.0, h = hash(vec3(floor(u * 8.0), 1.0, 2.0));
    // puffs sit still in the sky, so tie them to the route and not to the plane
    float slot = floor(now / 0.118) - k, uu = slot * 0.118 - 0.13;
    h = hash(vec3(slot, 1.0, 2.0));
    vec2 c = route(uu) + (vec2(h, fract(h * 7.0)) - 0.5) * (0.05 + 0.07 * age);
    c += DULL * vec2(0.22 * age + 0.1 * h, 0.16 * h);
    float size = 0.076 + 0.055 * sqrt(age) + 0.05 * DULL + 0.02 * WAIT;
    float d = length(p - c) / size;
    if (d > 1.6) continue;
    float left = mix(smoothstep(1.0, 0.55, age), 1.0, DONE) * (1.0 - 0.72 * DULL);
    left *= 1.0 - BREAK * step(0.45, fract(h * 13.0));
    float puff = smoothstep(1.15, 0.25, d + 0.35 * (noise(vec3(p * 13.0, slot)) - 0.5)) * left;
    thick = max(thick, puff);
    shade = max(shade, puff * clamp(0.5 + 0.6 * dot((p - c) / size, vec2(-0.5, 0.8)), 0.0, 1.0));
    float called = TOOL * step(mod(slot, 9.0), 1.5) + STREAM * exp(-k * 0.16);
    bright = max(bright, puff * called);
  }
  vec3 smoke = mix(mix(uColorA, uColorB, 0.5), mix(uColorB, vec3(1.0), 0.62 * (1.0 - DULL)), smoothstep(0.1, 0.8, shade));
  o = lay(o, mix(smoke, uColorA, bright * 0.55), thick * 0.95);
  // the plane, seen from above
  vec2 at = route(now), ahead = route(now + 0.02) - at;
  float a = atan(ahead.y, ahead.x) + BREAK * 0.4 * sin(t * 9.0);
  vec2 q = (p - at) * rot(-a) / 0.88;
  float roll = 0.75 + 0.25 * cos(t * 1.7);
  vec2 s = (p - at + vec2(-0.04, 0.09)) * rot(-a) / 0.88;
  float below = min(oval(s, vec2(0.19, 0.045)), box(s - vec2(0.03, 0.0), vec2(0.045, 0.21 * roll), 0.03));
  o = lay(o, uColorA * 0.2, smoothstep(0.03, -0.02, below) * 0.22);
  vec3 paint = mix(uColorA, vec3(1.0), 0.06), trim = mix(uColorB, vec3(1.0), 0.55);
  float tail = box(q + vec2(0.165, 0.0), vec2(0.026, 0.082 * roll), 0.018);
  o = lay(o, paint * (0.75 + 0.35 * step(0.0, q.y)), fill(tail));
  float wing = box(q - vec2(0.03, 0.0), vec2(0.05, 0.225 * roll), 0.035);
  o = lay(o, paint * (0.78 + 0.4 * smoothstep(-0.2, 0.2, q.y)), fill(wing));
  o = lay(o, trim, fill(max(wing + 0.008, abs(abs(q.y) - 0.15 * roll) - 0.02)));
  float hull = oval(q, vec2(0.205, 0.048));
  o = lay(o, mix(paint * 0.7, mix(paint, vec3(1.0), 0.35), smoothstep(-0.04, 0.035, q.y)), fill(hull));
  o = lay(o, uColorA * 0.25, fill(oval(q - vec2(0.045, 0.0), vec2(0.042, 0.022))));
  o = lay(o, trim, fill(box(q - vec2(0.212, 0.0), vec2(0.006, 0.075), 0.004)) * (0.45 + 0.3 * sin(t * 50.0) * (1.0 - DULL)));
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
    a: [0.353, 0.416, 0.643],
    b: [0.769, 0.831, 0.949],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.847, 0.251, 0.227],
    b: [0.663, 0.831, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.455, 0.816],
    b: [0.541, 0.933, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.824, 0.314, 0.047],
    b: [1, 0.847, 0.518],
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
 * Skywriter: a small plane writing loops in smoke.
 * The trail closes when done and drifts away when cancelled.
 */
export class OrbuxSkywriter extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'border:6px dotted var(--orbux-color-2,#a8d8ff);border-radius:50%;box-sizing:border-box;background:linear-gradient(-35deg,transparent 44%,var(--orbux-color,#e0483a) 45% 55%,transparent 56%) center/40% 40% no-repeat;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-skywriter')) {
  customElements.define('orbux-skywriter', OrbuxSkywriter);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-skywriter': OrbuxSkywriter;
  }
}
