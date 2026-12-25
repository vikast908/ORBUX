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

// Close enough to an ellipse's distance for soft edges.
float oval(vec2 p, vec2 b) {
  p += 0.00001;
  float k = length(p / b);
  return k * (k - 1.0) / length(p / (b * b));
}

// Polished metal: x runs from -1 to 1 across a rounded surface.
vec3 metal(float x) {
  float s = 0.5 + 0.5 * cos((x + 0.38) * 3.3);
  vec3 c = mix(uColorA * 0.38, mix(uColorA, uColorB, 0.85), s * s);
  return mix(c, vec3(1.0), smoothstep(0.9, 1.0, s) * 0.45 * (1.0 - DULL));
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
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float v = voice(t), blow = 0.25 + 0.9 * ENERGY;
  blow *= (1.0 - DONE) * (1.0 - 0.6 * WAIT) * (1.0 - DULL);
  // cord and ring at the top
  o = lay(o, mix(uColorA, uColorB, 0.25), fill(min(seg(vec2(abs(p.x), p.y), vec2(0.0, 0.86), vec2(0.4, 0.62)).x - 0.008, abs(length(p - vec2(0.0, 0.89)) - 0.035) - 0.01)));
  // the sail catches the wind and moves the clapper
  float sway = blow * (0.16 * sin(t * 1.7) + 0.08 * sin(t * 2.9 + 1.0));
  vec2 c = vec2(sway * 0.7, -0.08), s = vec2(sway * 1.7, -0.74);
  o = lay(o, mix(uColorA, uColorB, 0.25), fill(min(seg(p, vec2(0.0, 0.6), c).x, seg(p, c, s).x) - 0.007));
  // six tubes, long in the middle; the back three first
  for (int i = 0; i < 6; i++) {
    float j = float(i), k = j < 2.5 ? j * 2.0 : (j - 3.0) * 2.0 + 1.0;
    float x = (k - 2.5) * 0.172, front = step(2.5, j);
    float h = hash(vec3(k, 2.0, 2.0));
    float swing = blow * (0.07 * sin(t * (1.9 + 0.5 * h) + k * 0.7) + 0.035 * sin(t * 3.7 + k * 2.0));
    swing += BREAK * (0.42 * (2.5 - k) / 2.5 * (0.7 + 0.3 * h) + 0.05 * sin(t * 13.0 + k));
    float slot = t * (0.8 + 0.4 * h) + h * 5.0;
    float ring0 = step(0.4, hash(vec3(k, floor(slot), 3.0))) * exp(-fract(slot) * 2.4) * blow;
    ring0 = mix(ring0, max(ring0, exp(-mod(t * 5.0 - k, 6.0) * 0.9)), STREAM);
    ring0 = mix(ring0, step(abs(mod(floor(t * 1.6) * 5.0, 6.0) - k), 0.5) * exp(-fract(t * 1.6) * 1.7), TOOL);
    ring0 = max(ring0, DONE * (0.35 + 0.25 * sin(t * 2.0 + k)));
    swing += 0.018 * ring0 * sin(t * 42.0);
    vec2 q = (p - vec2(x, 0.6)) * rot(-swing);
    float len = 0.74 + 0.34 * sin((k + 0.6) * 0.62) - 0.1 * h, top = -0.14;
    o = lay(o, mix(uColorA, uColorB, 0.25), fill(max(abs(q.x) - 0.006, abs(q.y - top * 0.5) + top * 0.5)));
    float w = 0.052, tube = box(q - vec2(0.0, top - len * 0.5), vec2(w, len * 0.5), 0.012);
    o = lay(o, uColorB, exp(-max(tube, 0.0) * 15.0) * ring0 * 0.75);
    vec3 m = metal(q.x / w) * (0.72 + 0.28 * front);
    m = mix(m, mix(uColorB, vec3(1.0), 0.6), ring0 * 0.6);
    o = lay(o, m, fill(tube));
    o = lay(o, uColorA * 0.25, fill(length(q - vec2(0.0, top - 0.05)) - 0.014));
    o = lay(o, uColorA * 0.3, fill(oval(q - vec2(0.0, top - len + 0.008), vec2(w * 0.86, 0.018))));
    if (i == 2) {
      // the wooden clapper hangs between the rows
      float d = oval(p - c, vec2(0.13, 0.062));
      o = lay(o, mix(uColorA * 0.45, mix(uColorA, uColorB, 0.4), smoothstep(-0.05, 0.06, p.y - c.y)), fill(d));
    }
  }
  // carved top and sail
  float cap = oval(p - vec2(0.0, 0.6), vec2(0.56, 0.095));
  o = lay(o, uColorA * 0.32, fill(oval(p - vec2(0.0, 0.565), vec2(0.55, 0.09))));
  float grain = 0.5 + 0.5 * sin((p.y - 0.6) * 90.0 + 4.0 * noise(vec3(p.x * 5.0, 1.0, 1.0)));
  o = lay(o, mix(uColorA * 0.62, mix(uColorA, uColorB, 0.45), 0.35 + 0.35 * grain + 1.6 * (p.y - 0.6)), fill(cap));
  vec2 k = (p - s) * rot(-sway * 2.2);
  float sail = abs(k.x) * 0.9 + abs(k.y) * 0.62 - 0.125;
  o = lay(o, mix(uColorA * 0.6, mix(uColorA, uColorB, 0.5), smoothstep(0.1, -0.1, k.x)), fill(sail));
  o = lay(o, mix(uColorB, vec3(1.0), 0.2), line(sail + 0.035, 0.007));
  // gusts
  for (int i = 0; i < 3; i++) {
    float j = float(i), go = fract(t * 0.35 + j * 0.37);
    float y = 0.35 - 0.42 * j + 0.05 * sin(p.x * 5.0 + j * 2.0 + t);
    float gust = line(p.y - y, 0.008) * smoothstep(0.28, 0.0, abs(p.x + 1.1 - 2.2 * go));
    o = lay(o, uColorB, gust * blow * 0.6);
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
    a: [0.4, 0.439, 0.58],
    b: [0.831, 0.863, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.478, 0.298, 0.784],
    b: [0.894, 0.831, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.094, 0.486, 0.659],
    b: [0.706, 0.965, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.722, 0.337, 0.059],
    b: [1, 0.878, 0.604],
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
 * Wind Chimes: hanging metal tubes that sway and ring with the voice.
 * They tangle on error and hang still when the work is done.
 */
export class OrbuxWindChimes extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(var(--orbux-color,#8a5a2a),var(--orbux-color,#8a5a2a)) center 12%/62% 8% no-repeat,repeating-linear-gradient(90deg,transparent 0 5%,var(--orbux-color-2,#d8e6ff) 6% 12%,transparent 13% 17%) center 60%/66% 60% no-repeat;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-wind-chimes')) {
  customElements.define('orbux-wind-chimes', OrbuxWindChimes);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-wind-chimes': OrbuxWindChimes;
  }
}
