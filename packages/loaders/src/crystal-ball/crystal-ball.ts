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

// A clear shell in front of everything: a tinted rim and one window reflection.
vec4 glass(vec4 o, vec2 p, float px) {
  float r = length(p), body = smoothstep(1.0 + px, 1.0 - px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.45 * p.y), (pow(1.0 - z, 2.6) * 0.75 + 0.04) * body);
  vec2 k = (p - vec2(-0.45, 0.53)) * rot(-0.72);
  float shine = smoothstep(0.22, 0.14, abs(k.x)) * smoothstep(0.09, 0.04, abs(k.y + k.x * k.x * 1.1));
  return lay(o, vec3(1.0), shine * 0.5 * body * (1.0 - 0.6 * DULL));
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  // stand
  float foot = max(abs(p.x) - 0.36 - 0.2 * smoothstep(-0.72, -0.95, p.y), abs(p.y + 0.83) - 0.14);
  o = lay(o, metal(p.x / 0.56), fill(foot));
  o = lay(o, mix(uColorB, vec3(1.0), 0.3), line(p.y + 0.86, 0.012) * fill(foot) * 0.7);
  vec2 q = (p - vec2(0.0, 0.14)) / 0.84;
  float rad = length(q), z = sqrt(max(0.0, 1.0 - rad * rad));
  float ball0 = fill((rad - 1.0) * 0.84);
  o = lay(o, uColorA * 0.45, ball0 * 0.72 * (1.0 - 0.5 * DONE));
  // two layers of mist wound round the middle, turning at different speeds
  float mist = 0.0, glow = 0.0;
  for (int i = 0; i < 2; i++) {
    float k = float(i);
    vec2 g = q / (0.62 + 0.38 * z) * rot((1.0 - rad) * (2.6 - k) + t * (0.3 + 0.16 * k));
    vec2 drift = vec2(noise(vec3(g * 2.0, t * 0.3 + k * 5.0)), noise(vec3(g * 2.0 + 5.0, t * 0.3))) - 0.5;
    float m = noise(vec3(g * 2.6 + drift * 1.7, t * 0.22 + k * 9.0)) * 0.62 + noise(vec3(g * 6.0 + drift * 3.0, k)) * 0.38;
    m = smoothstep(0.42 - 0.08 * ENERGY, 0.8, m);
    mist = max(mist, m * (1.0 - 0.25 * k));
    glow += m * 0.5;
  }
  mist *= 1.0 - 0.95 * DONE * smoothstep(1.05, 0.6, rad);
  mist *= mix(1.0, smoothstep(0.35, -0.5, q.y), WAIT * 0.85);
  vec3 c = mix(uColorA, uColorB, smoothstep(0.1, 0.9, mist + 0.25 * q.y));
  c = mix(c, vec3(1.0), smoothstep(0.75, 1.0, mist) * 0.35 * (1.0 - DULL));
  o = lay(o, c, mist * ball0 * 0.95);
  // text arrives as bright threads drawn through the mist
  float thread = abs(q.y - 0.32 * sin(q.x * 3.0 - t * 2.4) * (1.0 - q.x * q.x));
  o = lay(o, mix(uColorB, vec3(1.0), 0.5), exp(-thread * 26.0) * STREAM * ball0);
  // tool calls: a different sign appears for each one
  float k = floor(t * 1.2), kind = mod(k, 3.0), show = sin(fract(t * 1.2) * 3.14159265);
  vec2 s = q * rot(0.3 * sin(t));
  float sign0 = kind < 0.5 ? abs(length(s) - 0.3) : kind < 1.5 ? abs(max(abs(s.x) * 0.866 + s.y * 0.5, -s.y) - 0.2) : abs(abs(s.x) + abs(s.y) - 0.36);
  o = lay(o, mix(uColorB, vec3(1.0), 0.6), (fill(sign0 - 0.018) + exp(-sign0 * 13.0) * 0.7) * TOOL * show * ball0);
  o = lay(o, uColorB, exp(-rad * 2.6) * DONE * 0.95 * ball0);
  float rays = 0.5 + 0.5 * cos(atan(q.y, q.x) * 12.0 + t * 0.6);
  o = lay(o, vec3(1.0), (exp(-rad * rad * 28.0) + exp(-rad * 6.0) * rays * 0.6) * DONE * ball0);
  float crack = min(seg(q, vec2(-0.3, 0.95), vec2(0.05, 0.3)).x, min(seg(q, vec2(0.05, 0.3), vec2(-0.2, -0.1)).x, min(seg(q, vec2(-0.2, -0.1), vec2(0.18, -0.7)).x, seg(q, vec2(0.05, 0.3), vec2(0.6, 0.1)).x)));
  o = lay(o, mix(uColorB, vec3(1.0), 0.6), fill(crack - 0.014) * BREAK * ball0);
  vec4 shell = glass(vec4(o.rgb, o.a), q, px / 0.84);
  o = shell;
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
    a: [0.329, 0.345, 0.612],
    b: [0.776, 0.792, 0.941],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.353, 0.184, 0.839],
    b: [0.918, 0.706, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.424, 0.784],
    b: [0.478, 0.973, 0.902],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.69, 0.263, 0.059],
    b: [1, 0.839, 0.447],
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
 * Crystal Ball: mist turning in a clear ball on a stand.
 * It clears to a bright light when the work is done.
 */
export class OrbuxCrystalBall extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 50% 42%,#fff,var(--orbux-color-2,#e0b0ff) 22%,var(--orbux-color,#5a2fd0) 52%,transparent 56%),linear-gradient(transparent 82%,var(--orbux-color,#5a2fd0) 83% 96%,transparent 97%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.3 + (this.#now[6] ?? 0) * 0.7;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-crystal-ball')) {
  customElements.define('orbux-crystal-ball', OrbuxCrystalBall);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-crystal-ball': OrbuxCrystalBall;
  }
}
