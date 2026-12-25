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

float figure(vec2 p, float n, float m) {
  p *= 3.14159265;
  return cos(n * p.x) * cos(m * p.y) - cos(m * p.x) * cos(n * p.y);
}
float tone(vec2 p, float k) {
  float n = 1.0 + floor(hash(vec3(k, 1.0, 2.0)) * 3.0);
  float m = n + 1.0 + floor(hash(vec3(k, 6.0, 2.0)) * 3.0);
  return figure(p * 0.78, n, m);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = smoothstep(1.0 + px, 1.0 - px, r);
  float beat = t * (0.42 + 0.5 * TOOL), k = floor(beat), go = smoothstep(0.55, 1.0, fract(beat));
  vec2 q = p * rot(0.25 * sin(t * 0.3) + STREAM * t * 0.35);
  q *= 1.0 + 0.02 * sin(r * 30.0 - t * 14.0) * (ENERGY + STREAM);
  float f = mix(tone(q, k), tone(q, k + 1.0), go);
  f = mix(f, sin(r * 15.7), CALM);
  float heap = exp(-r * r * 9.0);
  float shake = (0.25 + 0.75 * go) * ENERGY;
  float density = exp(-abs(f) * mix(7.0, 4.0, shake));
  density = mix(density, heap * 1.3, WAIT);
  density = mix(density, 0.3 + 0.5 * noise(vec3(p * 5.0, t * 1.4)), BREAK);
  // the plate: dark metal, lit from the top left
  float ring = 0.5 + 0.5 * cos((atan(p.y, p.x) - 2.3) * 2.0);
  vec3 metal = mix(uColorA * 0.16, uColorA * 0.62, pow(ring, 3.0) * 0.75 + 0.18);
  o = lay(o, metal, body * 0.95);
  // grains, in three sizes, that hop while the plate is moving
  for (int i = 0; i < 3; i++) {
    float j = float(i), scale = (26.0 + j * 13.0) * mix(0.62, 1.0, smoothstep(80.0, 320.0, uRes.y));
    float hop = floor(t * 12.0 + j);
    vec2 g = p * scale + shake * (vec2(hash(vec3(hop, j, 1.0)), hash(vec3(hop, j, 2.0))) - 0.5) * 0.7;
    g *= rot(0.4 + j * 1.1);
    vec2 id = floor(g), c = fract(g) - 0.5;
    float h = hash(vec3(id, j)), h2 = hash(vec3(id, j + 4.0));
    c -= (vec2(h, h2) - 0.5) * 0.5;
    float dot0 = smoothstep(0.36, 0.2, length(c)) * smoothstep(h * 0.95, h * 0.95 + 0.1, density * 1.25);
    vec3 sand = mix(mix(uColorA, uColorB, 0.62 + 0.38 * h2), vec3(1.0), 0.45 * h2 * h2 * (1.0 - DULL));
    o = lay(o, uColorA * 0.1, smoothstep(0.4, 0.2, length(c + vec2(-0.12, 0.14))) * 0.5 * step(h * 0.95, density * 1.25) * body);
    o = lay(o, sand, dot0 * body * smoothstep(0.98, 0.93, r));
  }
  float edge = smoothstep(0.93, 0.965, r) * body;
  o = lay(o, mix(uColorA, uColorB, 0.25 + 0.75 * pow(ring, 2.0)), edge * 0.9);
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
    a: [0.298, 0.314, 0.471],
    b: [0.812, 0.816, 0.91],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.294, 0.235, 0.753],
    b: [1, 0.878, 0.659],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.031, 0.435, 0.612],
    b: [0.706, 1, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.549, 0.184, 0.071],
    b: [1, 0.812, 0.4],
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
 * Cymatics: sand on a vibrating plate, shaken into patterns by sound.
 * Each tone has its own figure; it settles into plain rings when done.
 */
export class OrbuxCymatics extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-radial-gradient(circle,var(--orbux-color-2,#ffe0a8) 0 3%,var(--orbux-color,#3a2f8c) 5% 14%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-cymatics')) {
  customElements.define('orbux-cymatics', OrbuxCymatics);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-cymatics': OrbuxCymatics;
  }
}
