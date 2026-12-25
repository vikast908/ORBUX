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
  float orbit = 0.79, R = 0.47;
  float a = 0.9 - t * 0.55;
  vec2 c = vec2(cos(a), sin(a)) * orbit;
  float dash = step(0.35, fract(atan(p.y, p.x) * 9.5493));
  o = lay(o, mix(uColorA, uColorB, 0.5), line(r - orbit, 0.005) * dash * 0.6);
  // the beam is a cone from the dish to the ground
  vec2 q = p * rot(-a);
  float along = (orbit - q.x) / (orbit - R), spread = 0.02 + 0.17 * along;
  float cone = smoothstep(spread + 0.02, spread - 0.03, abs(q.y)) * step(0.0, along) * step(R - 0.05, length(q)) * step(0.0, q.x);
  float rings = 0.5 + 0.5 * sin(along * 24.0 - t * 11.0);
  float link = 0.12 * ENERGY + STREAM * (0.35 + 0.65 * rings) + DONE * 0.6;
  link = mix(link, step(0.35, fract(t * 1.3)) * (0.35 + 0.65 * smoothstep(0.35, 0.65, rings)), TOOL);
  link *= (1.0 - WAIT) * (1.0 - BREAK * step(0.35, hash(vec3(floor(t * 14.0), 1.0, 1.0)))) * (1.0 - DULL);
  o = lay(o, mix(uColorB, vec3(1.0), 0.25), cone * link * 0.8);
  // the planet
  float air = exp(-max(r - R, 0.0) * 15.0);
  o = lay(o, uColorB, air * 0.5 * (1.0 - 0.6 * DULL));
  if (r < R + px) {
    vec2 g = p / R;
    float z = sqrt(max(0.0, 1.0 - dot(g, g)));
    vec3 n = vec3(g, z), m = n;
    m.xy *= rot(0.3);
    m.xz *= rot(t * 0.2);
    vec3 bend = vec3(noise(m * 3.0), noise(m * 3.0 + 9.0), noise(m * 3.0 + 17.0)) - 0.5;
    float land = noise(m * 2.1 + 3.0 + bend) * 0.62 + noise(m * 5.3 + bend * 3.0) * 0.38;
    float day = smoothstep(-0.25, 0.75, dot(n, normalize(vec3(-0.55, 0.6, 0.5))));
    vec3 ground = mix(uColorA * 0.85, mix(uColorA, uColorB, 0.68), smoothstep(0.47, 0.55, land));
    float haze = smoothstep(0.56, 0.74, noise(m * 3.4 + vec3(t * 0.05, 7.0, 0.0)) * 0.7 + noise(m * 9.0) * 0.3);
    ground = mix(ground, vec3(1.0), haze * 0.75 * (1.0 - 0.5 * DULL));
    vec3 col = ground * (0.2 + 0.95 * day);
    float lights = step(0.86, hash(floor(m * 17.0))) * smoothstep(0.5, 0.56, land) * (1.0 - day);
    col += uColorB * lights * 0.9 + uColorB * pow(1.0 - z, 3.0) * 0.6;
    // where the beam lands
    float spot = length(q - vec2(R * 0.88, 0.0));
    col = mix(col, mix(uColorB, vec3(1.0), 0.5), exp(-spot * 9.0) * link);
    o = lay(o, col, fill(r - R));
  }
  // the satellite: dish toward the planet, panels to the sides
  vec2 s = (p - c) * rot(-a - BREAK * t * 3.0);
  o = lay(o, uColorB, exp(-length(s) * 9.0) * 0.25);
  float panel = box(vec2(s.x, abs(s.y) - 0.165), vec2(0.062, 0.095), 0.008);
  vec2 cell = abs(fract(vec2(s.x * 16.0, s.y * 16.0)) - 0.5);
  o = lay(o, mix(uColorA * 0.75, uColorB, 0.25 + 0.35 * smoothstep(0.38, 0.46, max(cell.x, cell.y))), fill(panel));
  o = lay(o, mix(uColorB, vec3(1.0), 0.35), line(panel, 0.006));
  o = lay(o, mix(uColorA, uColorB, 0.5), fill(box(s, vec2(0.012, 0.09), 0.004)));
  o = lay(o, mix(mix(uColorA, uColorB, 0.3), mix(uColorB, vec3(1.0), 0.3), smoothstep(-0.05, 0.05, s.y)), fill(box(s, vec2(0.058, 0.055), 0.014)));
  float dish = max(length(s + vec2(0.105, 0.0)) - 0.062, -(length(s + vec2(0.145, 0.0)) - 0.066));
  o = lay(o, mix(uColorA, uColorB, 0.5), fill(dish - 0.008));
  o = lay(o, mix(uColorB, vec3(1.0), 0.6), fill(dish + 0.004));
  float blink = mix(step(0.5, fract(t * 1.1)), step(0.8, fract(t * 0.7)), WAIT);
  vec2 lamp = s - vec2(0.07, 0.0);
  o = lay(o, mix(uColorB, vec3(1.0), 0.6), (fill(length(lamp) - 0.014) + exp(-length(lamp) * 26.0)) * blink * (1.0 - DULL));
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
    a: [0.29, 0.373, 0.58],
    b: [0.737, 0.804, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.141, 0.314, 0.8],
    b: [0.604, 0.894, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.455, 0.706],
    b: [0.494, 1, 0.878],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.69, 0.282, 0.059],
    b: [1, 0.831, 0.4],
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
 * Satellite: a satellite circling a planet and beaming signals down.
 * It tumbles on error and holds a steady link when the work is done.
 */
export class OrbuxSatellite extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 40% 38%,var(--orbux-color-2,#8fe6ff),var(--orbux-color,#1f4fc0) 38%,transparent 42%);border:1px dashed var(--orbux-color-2,#8fe6ff);border-radius:50%;box-sizing:border-box;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-satellite')) {
  customElements.define('orbux-satellite', OrbuxSatellite);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-satellite': OrbuxSatellite;
  }
}
