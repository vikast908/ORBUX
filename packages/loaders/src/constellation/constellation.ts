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

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}

// A clear shell in front of everything: a tinted rim and one window reflection.
vec4 glass(vec4 o, vec2 p, float px) {
  float r = length(p), body = smoothstep(1.0 + px, 1.0 - px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.45 * p.y), (pow(1.0 - z, 2.6) * 0.75 + 0.04) * body);
  vec2 k = (p - vec2(-0.45, 0.53)) * rot(-0.72);
  float shine = smoothstep(0.22, 0.14, abs(k.x)) * smoothstep(0.09, 0.04, abs(k.y + k.x * k.x * 1.1));
  return lay(o, vec3(1.0), shine * 0.5 * body * (1.0 - 0.6 * DULL));
}

vec2 star(float i) {
  if (i < 0.5) return vec2(0.72, 0.34);
  if (i < 1.5) return vec2(0.48, 0.4);
  if (i < 2.5) return vec2(0.16, 0.18);
  if (i < 3.5) return vec2(-0.06, 0.74);
  if (i < 4.5) return vec2(-0.2, 0.1);
  if (i < 5.5) return vec2(-0.76, 0.02);
  if (i < 6.5) return vec2(-0.58, -0.24);
  if (i < 7.5) return vec2(-0.1, -0.16);
  if (i < 8.5) return vec2(0.06, -0.72);
  if (i < 9.5) return vec2(0.3, -0.06);
  return vec2(0.48, 0.4);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = fill(r - 1.0);
  vec2 drift = p + 0.35 * (vec2(noise(vec3(p * 3.0, 7.0)), noise(vec3(p * 3.0, 13.0))) - 0.5);
  float cloud = noise(vec3(drift * 2.6, t * 0.1)) * 0.5 + noise(vec3(drift * 5.7, 4.0)) * 0.3 + noise(vec3(drift * 11.0, 9.0)) * 0.2;
  o = lay(o, mix(uColorA * 0.12, uColorA * 0.62, smoothstep(0.32, 0.78, cloud + 0.18 * p.y)), body * 0.95);
  for (int i = 0; i < 2; i++) {
    float k = float(i), scale = 9.0 + 8.0 * k;
    vec2 g = p * rot(0.5 + k + 0.03 * t) * scale, id = floor(g);
    float h = hash(vec3(id, k)), h2 = hash(vec3(id, k + 3.0));
    float d = length(fract(g) - 0.5 - (vec2(h, h2) - 0.5) * 0.6);
    o = lay(o, mix(uColorB, vec3(1.0), 0.5), smoothstep(0.11, 0.0, d) * step(0.45, h) * (0.35 + 0.5 * pow(0.5 + 0.5 * sin(t * 2.0 + h * 40.0), 3.0)) * body);
  }
  float reach = mix(min(fract(t * 0.13) * 13.0, 10.0), 10.0, max(DONE, max(STREAM, max(TOOL, DULL))));
  reach *= 1.0 - WAIT;
  for (int i = 0; i < 10; i++) {
    float k = float(i);
    vec2 fallA = BREAK * vec2(0.1 * sin(k * 3.0), -0.12 * fract(k * 0.37 + t * 0.3)), fallB = BREAK * vec2(0.1 * sin(k * 3.0 + 3.0), -0.12 * fract(k * 0.37 + 0.37 + t * 0.3));
    vec2 a = star(k) + fallA, b = star(k + 1.0) + fallB;
    vec2 d = seg(p, a, b);
    float drawn = step(d.y, clamp(reach - k, 0.0, 1.0)) * step(0.001, reach - k);
    drawn *= 1.0 - BREAK * step(abs(d.y - 0.5), 0.27);
    float lit = 0.55 + 0.45 * DONE;
    lit = mix(lit, 0.3 + 0.9 * exp(-mod(t * 7.0 - k - d.y, 10.0) * 0.8), STREAM);
    lit = mix(lit, 0.2 + step(abs(mod(floor(t * 1.7) * 3.0, 10.0) - k), 0.5), TOOL);
    o = lay(o, uColorB, exp(-d.x * 26.0) * drawn * lit * 0.55 * body);
    o = lay(o, mix(uColorB, vec3(1.0), 0.35), fill(d.x - 0.0085) * drawn * min(lit, 1.0) * body);
    float beat = 0.7 + 0.3 * sin(t * 2.6 + k * 2.0), s = length(p - a);
    vec2 v = abs(p - a);
    float cross0 = exp(-v.x * 60.0 - v.y * 11.0) + exp(-v.y * 60.0 - v.x * 11.0);
    o = lay(o, uColorB, (exp(-s * 15.0) * 0.8 + cross0 * 0.6) * beat * body);
    o = lay(o, mix(uColorB, vec3(1.0), 0.8 * (1.0 - DULL)), fill(s - 0.024 * (0.8 + 0.4 * beat)) * body);
  }
  o.a *= body;
  o = glass(o, p, px);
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
    a: [0.282, 0.329, 0.549],
    b: [0.761, 0.804, 0.925],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.247, 0.263, 0.784],
    b: [0.804, 0.831, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.384, 0.643],
    b: [0.565, 0.957, 1],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.478, 0.227, 0.361],
    b: [1, 0.847, 0.565],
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
 * Constellation: stars in a globe of night sky, joined line by line.
 * The full figure is a bird in flight, complete when the work is done.
 */
export class OrbuxConstellation extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,#fff 0 6%,transparent 9%) 0 0/24% 24%,radial-gradient(circle,var(--orbux-color,#3b3fae),#0a0c26);border-radius:50%;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 0.7;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-constellation')) {
  customElements.define('orbux-constellation', OrbuxConstellation);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-constellation': OrbuxConstellation;
  }
}
