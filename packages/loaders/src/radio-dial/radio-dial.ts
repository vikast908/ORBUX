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
  float v = voice(t);
  // an arched wooden case
  vec2 q = p - vec2(0.0, -0.02);
  float arch0 = q.y > 0.12 ? length(q - vec2(0.0, 0.12)) - 0.7 : box(q - vec2(0.0, -0.27), vec2(0.7, 0.44), 0.06);
  if (q.y < 0.12) arch0 = max(arch0, abs(q.x) - 0.7);
  o = lay(o, uColorA * 0.3, fill(box(vec2(abs(q.x) - 0.5, q.y + 0.73), vec2(0.12, 0.05), 0.02)));
  float grain = noise(vec3(p.x * 4.0, p.y * 26.0 + 2.0 * noise(vec3(p * 3.0, 1.0)), 1.0));
  vec3 wood = mix(uColorA * 0.42, mix(uColorA, uColorB, 0.3), 0.3 + 0.4 * grain + 0.3 * p.y);
  o = lay(o, wood, fill(arch0));
  o = lay(o, mix(uColorB, vec3(1.0), 0.1), line(arch0 + 0.055, 0.008) * 0.7);
  o = lay(o, vec3(1.0), smoothstep(0.03, 0.0, abs(arch0 + 0.02)) * smoothstep(0.1, 0.8, p.y - p.x * 0.5) * 0.4 * (1.0 - DULL));
  // cloth and fretwork
  vec2 g = q - vec2(0.0, 0.16);
  float hole = g.y > 0.0 ? length(g) - 0.52 : max(abs(g.x) - 0.52, -g.y - 0.07);
  float weave = 0.5 + 0.25 * sin(p.x * 95.0) + 0.25 * sin(p.y * 95.0);
  float thump = pow(0.5 + 0.5 * sin(length(g) * 19.0 - t * 12.0), 3.0) * v;
  o = lay(o, mix(mix(uColorA * 0.3, uColorB, 0.3 + 0.16 * weave), uColorB, thump * 0.75), fill(hole));
  float fret = min(abs(abs(g.x) - 0.17) - 0.022, abs(length(g - vec2(0.0, 0.02)) - 0.29) - 0.02);
  o = lay(o, uColorA * 0.16, fill(fret - 0.012) * fill(hole) * 0.6);
  o = lay(o, wood * 1.12, fill(fret) * fill(hole));
  o = lay(o, uColorA * 0.22, line(hole, 0.012));
  // lit scale
  vec2 s = q - vec2(0.0, -0.42);
  float glassd = max(length(s * vec2(0.86, 1.0)) - 0.42, -s.y);
  float lamp = (0.62 + 0.3 * v + 0.25 * DONE) * (1.0 - 0.45 * WAIT * (0.5 + 0.5 * sin(t * 1.6))) * (1.0 - 0.85 * DULL);
  o = lay(o, uColorB, exp(-max(glassd, 0.0) * 13.0) * 0.45 * lamp * fill(arch0));
  o = lay(o, metal(s.x * 2.0), fill(glassd - 0.028));
  vec3 card = mix(uColorA * 0.3, mix(uColorB, vec3(1.0), 0.35), lamp * (1.05 - 1.1 * length(s)));
  float snow = hash(vec3(floor(s * 46.0), floor(t * 18.0)));
  card = mix(card, mix(uColorA * 0.15, vec3(1.0), snow), BREAK * 0.75);
  o = lay(o, card, fill(glassd));
  float sa = atan(s.x, s.y), sr = length(s * vec2(0.86, 1.0));
  float tick = abs(fract(sa * 9.0) - 0.5) / 9.0 * sr;
  float long0 = step(abs(fract(sa * 1.8) - 0.5), 0.1);
  o = lay(o, uColorA * 0.35, fill(max(tick - 0.005 - 0.003 * long0, abs(sr - 0.35) - 0.022 - 0.018 * long0)) * step(abs(sa), 1.42) * fill(glassd));
  o = lay(o, uColorA * 0.35, line(sr - 0.27, 0.004) * step(abs(sa), 1.42) * fill(glassd) * 0.7);
  float hunt = 0.95 * sin(t * 0.8) + 0.2 * sin(t * 3.1);
  float k = floor(t * 1.4), from = hash(vec3(k, 1.0, 1.0)) * 2.4 - 1.2, to = hash(vec3(k + 1.0, 1.0, 1.0)) * 2.4 - 1.2;
  float n = mix(hunt, 0.35 + 0.03 * v * sin(t * 20.0), STREAM);
  n = mix(n, mix(from, to, smoothstep(0.0, 0.3, fract(t * 1.4))), TOOL);
  n = mix(n, 1.0 * sin(t * 0.55), WAIT);
  n = mix(n, 0.0, max(DONE, DULL));
  n = mix(n, 0.9 * sin(t * 7.0) * noise(vec3(t * 3.0, 1.0, 1.0)), BREAK);
  vec2 e = s * rot(n);
  o = lay(o, uColorA * 0.2, fill(max(abs(e.x - 0.012) - 0.01, abs(e.y - 0.19) - 0.19)) * fill(glassd) * 0.35);
  o = lay(o, mix(vec3(0.86, 0.12, 0.1), uColorA * 0.6, max(DULL, DONE)), fill(max(abs(e.x) - 0.011, abs(e.y - 0.19) - 0.19)) * fill(glassd));
  o = ball(o, s - vec2(0.0, 0.005), 0.05, uColorA * 0.35, mix(uColorB, vec3(1.0), 0.2));
  // knobs turn with the needle
  for (int i = 0; i < 3; i++) {
    float j = float(i) - 1.0;
    vec2 kq = q - vec2(j * 0.36, -0.57);
    float kr = 0.078 - 0.02 * step(abs(j), 0.5);
    float ka = atan(kq.x, kq.y) + (j > 0.5 ? n * 2.0 : 0.6);
    o = lay(o, uColorA * 0.2, smoothstep(0.03, -0.01, length(kq + vec2(-0.012, 0.018)) - kr) * 0.6);
    o = lay(o, mix(uColorA * 0.25, mix(uColorB, vec3(1.0), 0.15), 0.35 + 0.5 * dot(kq, vec2(-0.5, 0.8)) / kr) * (0.9 + 0.1 * cos(ka * 14.0)), fill(length(kq) - kr));
    o = lay(o, uColorA * 0.2, fill(max(abs(sin(ka)) * length(kq) - 0.008, abs(length(kq) - kr * 0.6) - kr * 0.28)) * step(0.0, cos(ka)));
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
    a: [0.392, 0.392, 0.471],
    b: [0.839, 0.824, 0.816],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.604, 0.29, 0.11],
    b: [1, 0.863, 0.573],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.102, 0.471, 0.58],
    b: [0.722, 0.98, 0.918],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.722, 0.22, 0.055],
    b: [1, 0.8, 0.345],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.353, 0.424, 0.58],
    b: [0.816, 0.871, 0.957],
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
 * Radio Dial: a warm old radio whose needle searches for the station.
 * It holds steady while speaking and fills with static on error.
 */
export class OrbuxRadioDial extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 50% 100%,var(--orbux-color-2,#ffd58a) 0 55%,transparent 57%) center 62%/62% 30% no-repeat,var(--orbux-color,#8a3f1a);border-radius:46% 46% 10% 10%;clip-path:inset(8% 14%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-radio-dial')) {
  customElements.define('orbux-radio-dial', OrbuxRadioDial);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-radio-dial': OrbuxRadioDial;
  }
}
