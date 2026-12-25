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

// Polished metal: x runs from -1 to 1 across a rounded surface.
vec3 metal(float x) {
  float s = 0.5 + 0.5 * cos((x + 0.38) * 3.3);
  vec3 c = mix(uColorA * 0.38, mix(uColorA, uColorB, 0.85), s * s);
  return mix(c, vec3(1.0), smoothstep(0.9, 1.0, s) * 0.45 * (1.0 - DULL));
}

// A small sphere lit from the top left.
vec4 ball(vec4 o, vec2 q, float rad, vec3 dark, vec3 light) {
  float d = length(q) / rad, z = sqrt(max(0.0, 1.0 - d * d));
  float l = clamp(dot(vec3(q / rad, z), vec3(-0.46, 0.62, 0.63)), 0.0, 1.0);
  vec3 c = mix(dark, light, l) + pow(l, 18.0) * 0.5 * (1.0 - 0.7 * DULL);
  return lay(o, c, fill(length(q) - rad));
}

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}

// A stand-in for a voice: loud and uneven while speaking, near silent otherwise.
float voice(float t) {
  float say = 0.35 + 0.65 * noise(vec3(t * 2.6, 1.0, 1.0)) * (0.55 + 0.45 * sin(t * 9.0));
  float v = 0.42 * ENERGY * say;
  v = mix(v, say, STREAM);
  v = mix(v, exp(-fract(t * 1.6) * 3.0), TOOL);
  v = mix(v, 0.1 + 0.06 * sin(t * 1.8), WAIT);
  return mix(v, 0.12, DONE) * (1.0 - DULL);
}
// The fork with its tines pushed apart by bend. Returns distance and x across the bar.
vec2 fork(vec2 p, float bend, float crook) {
  float u = clamp((p.y + 0.12) / 0.95, 0.0, 1.0);
  if (p.x > 0.0) p.x = max(p.x - crook * u * u, 0.0);
  float x = abs(p.x) - bend * u * u;
  float w = 0.052;
  float d, across;
  if (p.y > -0.12) { across = (x - 0.185) * sign(p.x); d = box(vec2(x - 0.185, p.y - 0.315), vec2(w, 0.515), 0.02); }
  else { float a = length(p - vec2(0.0, -0.12)) - 0.185; across = a * sign(p.x); d = abs(a) - w; }
  float stem = box(p - vec2(0.0, -0.53), vec2(0.045 + 0.012 * smoothstep(-0.4, -0.75, p.y), 0.24), 0.02);
  if (stem < d) { d = stem; across = p.x * 0.95; }
  return vec2(d, across / w);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float v = max(voice(t), 0.42 * DONE);
  vec2 heart = p - vec2(0.0, 0.42);
  // pressure waves on each side, one side behind the other by half a beat
  float far = length(heart * vec2(1.0, 0.8));
  float side = smoothstep(0.24, 0.42, abs(p.x)) * smoothstep(1.15, 0.5, abs(atan(heart.y, abs(p.x))));
  float phase = far * 27.0 - t * 9.0;
  phase += BREAK * 5.0 * (noise(vec3(p * 6.0, t * 4.0)) - 0.5);
  float crest = pow(0.5 + 0.5 * cos(phase), 5.0);
  float strike = TOOL * exp(-pow((far - fract(t * 1.6) * 1.2) * 5.0, 2.0));
  float loud = clamp(v * 1.15 + strike, 0.0, 1.0) * exp(-max(far - 0.3, 0.0) * 1.5);
  o = lay(o, mix(uColorA, uColorB, 0.45 + 0.4 * crest), crest * side * loud);
  o = lay(o, uColorB, exp(-abs(abs(p.x) - 0.19) * 9.0) * smoothstep(-0.3, 0.8, p.y) * smoothstep(1.0, 0.75, p.y) * v * 0.55);
  // tines move too fast to see, so draw where they swing between
  float amp = 0.075 * v + 0.02 * TOOL * exp(-fract(t * 1.6) * 3.0);
  float crook = BREAK * 0.16;
  for (int i = 0; i < 4; i++) {
    float k = float(i) / 3.0 * 2.0 - 1.0;
    vec2 g = fork(p, amp * k, crook);
    o = lay(o, mix(uColorA, uColorB, 0.7), fill(g.x) * 0.24 * step(0.008, amp));
  }
  vec2 f = fork(p, amp * 0.35 * sin(t * 31.0), crook);
  vec3 steel = metal(f.y * 0.95);
  steel = mix(steel, mix(uColorB, vec3(1.0), 0.6), 0.35 * v * smoothstep(-0.2, 0.8, p.y));
  float dim0 = 1.0 - 0.4 * step(0.01, amp) * smoothstep(0.1, 0.8, p.y);
  o = lay(o, steel, fill(f.x) * dim0);
  o = ball(o, p - vec2(0.0, -0.81), 0.085, uColorA * 0.45, mix(uColorB, vec3(1.0), 0.2));
  o = lay(o, uColorA * 0.3, line(p.y + 0.36, 0.008) * fill(abs(p.x) - 0.052));
  // the little hammer that strikes it for a tool call
  float hit = fract(t * 1.6);
  float sw = 0.75 * sin(min(hit * 1.6, 1.0) * 3.14159265);
  vec2 h = (p - vec2(0.72, -0.42)) * rot(-0.52 + sw * 0.55);
  float arm = seg(h, vec2(0.0), vec2(0.0, 0.62)).x - 0.018;
  float head0 = box(h - vec2(-0.02, 0.64), vec2(0.095, 0.052), 0.03);
  o = lay(o, uColorA * 0.6, fill(arm) * TOOL);
  o = lay(o, mix(uColorA * 0.5, uColorB, 0.4 + 5.0 * (h.y - 0.64)), fill(head0) * TOOL);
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
    a: [0.361, 0.4, 0.557],
    b: [0.8, 0.839, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.29, 0.314, 0.847],
    b: [0.769, 0.808, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.486, 0.753],
    b: [0.58, 0.965, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.737, 0.298, 0.063],
    b: [1, 0.847, 0.471],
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
 * Tuning Fork: a steel fork that hums with visible waves.
 * It is struck for each tool call and holds one pure note when done.
 */
export class OrbuxTuningFork extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(var(--orbux-color,#4a5ad0),var(--orbux-color-2,#c8d8ff)) 38% 20%/7% 54% no-repeat,linear-gradient(var(--orbux-color,#4a5ad0),var(--orbux-color-2,#c8d8ff)) 62% 20%/7% 54% no-repeat,linear-gradient(var(--orbux-color-2,#c8d8ff),var(--orbux-color,#4a5ad0)) 50% 84%/8% 34% no-repeat;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-tuning-fork')) {
  customElements.define('orbux-tuning-fork', OrbuxTuningFork);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-tuning-fork': OrbuxTuningFork;
  }
}
