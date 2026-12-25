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

// A small landscape: sky, sun, two ridges and water.
vec3 scene(vec2 c) {
  vec3 sky = mix(mix(uColorB, vec3(1.0), 0.18), uColorA, smoothstep(-0.2, 0.95, c.y));
  float sun = length(c - vec2(0.2, 0.16));
  sky = mix(sky, mix(uColorB, vec3(1.0), 0.75), step(sun, 0.27));
  sky = mix(sky, mix(uColorB, sky, 0.4), step(0.27, sun) * step(sun, 0.41));
  float back = 0.26 - abs(c.x + 0.42) * 0.8, front = 0.02 - abs(c.x - 0.5) * 0.62;
  if (c.y < back) sky = mix(uColorA, uColorB, 0.32) * (c.x < -0.42 ? 1.12 : 0.8);
  if (c.y < front) sky = uColorA * (c.x < 0.5 ? 0.78 : 0.52);
  if (c.y < -0.3) {
    sky = mix(uColorA * 0.62, mix(uColorA, uColorB, 0.3), step(0.6, hash(vec3(floor(c * 7.0), 1.0))));
    if (abs(c.x - 0.2) < 0.2 + 0.1 * hash(vec3(floor(c.y * 7.0), 4.0, 1.0)) && hash(vec3(floor(c.y * 6.6), 2.0, floor(c.x * 7.0))) > 0.35) sky = mix(uColorB, vec3(1.0), 0.45);
  }
  return sky;
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float n = 0.137;
  vec2 g = p / n, id = floor(g + 0.5), q = (g - id) * n, c = id * n;
  float here = step(length(c), 0.88);
  float h = hash(vec3(id, 3.0));
  // painting order: roughly from the ground up
  float order = clamp((c.y + 0.9) / 1.8 * 0.72 + h * 0.28, 0.0, 1.0);
  float cyc = fract(t * 0.11 + 0.3);
  float done0 = uProgress >= 0.0 ? uProgress : min(cyc / 0.82, 1.0) * 1.02;
  done0 = mix(done0, 1.02, DONE);
  if (uProgress < 0.0) done0 = mix(done0, 0.55, DULL);
  done0 = mix(done0, uProgress >= 0.0 ? uProgress : 0.12, WAIT);
  float on = smoothstep(order - 0.004, order + 0.03, done0);
  if (uProgress >= 0.0) on = step(order, uProgress);
  on = max(on, step(0.995, done0));
  float fresh = on * smoothstep(0.09, 0.0, done0 - order) * (1.0 - DONE) * (1.0 - WAIT) * (1.0 - DULL);
  vec2 from = id;
  if (BREAK > 0.5) { on = max(on, 0.85); if (h > 0.42) { float k = floor(t * 3.0 + h * 5.0); from += floor(vec2(hash(vec3(id, k)), hash(vec3(id, k + 7.0))) * 9.0 - 4.0); } }
  vec3 col = scene(from * n);
  float size = 0.0605 * (0.35 + 0.65 * on) + 0.006 * fresh;
  float d = box(q, vec2(size), 0.012);
  float breathe = 0.5 + 0.5 * sin(t * 2.2 - length(c) * 5.0);
  o = lay(o, mix(uColorA, uColorB, 0.5), fill(box(q, vec2(0.058), 0.012)) * here * (0.3 + 0.16 * breathe * WAIT));
  col = mix(col, mix(uColorB, vec3(1.0), 0.6), fresh * 0.7);
  float shine = DONE * exp(-pow((c.x + c.y + 1.8 - fract(t * 0.35) * 4.5) * 3.2, 2.0));
  col = mix(col, vec3(1.0), shine * 0.6);
  col *= 0.9 + 0.2 * smoothstep(-0.05, 0.05, q.y - q.x * 0.4);
  o = lay(o, uColorB, exp(-max(d, 0.0) * 40.0) * fresh * here * 0.7);
  o = lay(o, col, fill(d) * on * here);
  // tool calls pick a square
  float k = floor(t * 2.2);
  vec2 pick = floor(vec2(hash(vec3(k, 1.0, 1.0)), hash(vec3(k, 2.0, 1.0))) * 9.0 - 4.0) * n;
  float frame = abs(box(p - pick, vec2(0.088), 0.02)) - 0.013;
  o = lay(o, uColorA * 0.3, fill(frame - 0.01) * TOOL * 0.6);
  o = lay(o, mix(uColorB, vec3(1.0), 0.7), fill(frame) * TOOL);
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
    a: [0.329, 0.369, 0.612],
    b: [0.776, 0.804, 0.941],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.353, 0.208, 0.847],
    b: [1, 0.69, 0.416],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.424, 0.769],
    b: [0.525, 0.957, 0.863],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.753, 0.227, 0.11],
    b: [1, 0.812, 0.369],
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
 * Pixel Canvas: a picture that fills in square by square.
 * With `progress` set, the number of squares shows exactly how much is done.
 */
export class OrbuxPixelCanvas extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(var(--orbux-color,#5a3ae0),var(--orbux-color-2,#ffb36b));mask:linear-gradient(#000 82%,transparent 0) 0 0/14% 14%,linear-gradient(90deg,#000 82%,transparent 0) 0 0/14% 14%;mask-composite:intersect;border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-pixel-canvas')) {
  customElements.define('orbux-pixel-canvas', OrbuxPixelCanvas);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pixel-canvas': OrbuxPixelCanvas;
  }
}
