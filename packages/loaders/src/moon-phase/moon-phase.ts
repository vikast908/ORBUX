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

// Slope in xyz and height in w, worked out together so each pixel looks only once.
vec4 craters(vec3 n, float scale) {
  // a pit with a raised rim, one per cell of a 3D grid
  vec3 q = n * scale, id = floor(q - 0.5);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float k = float(i);
    vec3 c = id + vec3(mod(k, 2.0), mod(floor(k * 0.5), 2.0), floor(k * 0.25));
    float h = hash(c), h2 = hash(c + 5.0);
    float size = 0.16 + 0.3 * h * h2;
    vec3 v = q - c - 0.25 - 0.5 * vec3(h, h2, fract((h + h2) * 7.0));
    float d = length(v) / size;
    float rim = clamp((1.35 - d) / 0.35, 0.0, 1.0), pit = clamp((1.0 - d) / 0.55, 0.0, 1.0);
    sum.w += (rim * rim * (3.0 - 2.0 * rim) * 0.45 - pit * pit * (3.0 - 2.0 * pit)) * size;
    float slope = -6.0 * rim * (1.0 - rim) / 0.35 * 0.45 + 6.0 * pit * (1.0 - pit) / 0.55;
    sum.xyz += v / max(length(v), 1e-3) * slope * scale;
  }
  return sum;
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = smoothstep(1.0 + px, 1.0 - px, r);
  float rad = min(r, 0.9999);
  vec3 n = vec3(p * (rad / max(r, 1e-4)), sqrt(1.0 - rad * rad));
  vec3 m = n;
  m.xy *= rot(0.25);
  m.xz *= rot(0.5 + 0.12 * sin(t * 0.4) + STREAM * t * 0.5);
  vec4 land = craters(m, 2.6) * 0.34 + craters(m + 3.0, 5.5) * 0.15;
  float h = land.w, grit = noise(m * 13.0);
  vec2 e = vec2(0.02, 0.0);
  vec3 bump = land.xyz + vec3(noise((m + e.xyy) * 13.0), noise((m + e.yxy) * 13.0), noise((m + e.yyx) * 13.0)) * 2.4 - grit * 2.4;
  bump.xz *= rot(-(0.5 + 0.12 * sin(t * 0.4) + STREAM * t * 0.5));
  bump.xy *= rot(-0.25);
  vec3 g = normalize(n - bump * 0.62);
  // 0 is a new moon, 1 is full
  float full = uProgress >= 0.0 ? uProgress : 0.5 - 0.5 * cos(t * 0.85 + 1.4);
  full = mix(full, 0.17 + 0.05 * sin(t), WAIT);
  full = mix(full, 1.0, max(smoothstep(0.4, 1.0, CALM) * (1.0 - DULL), BREAK));
  full = mix(full, uProgress >= 0.0 ? full : 0.5, DULL);
  // a full moon is still lit a little from the side, or its craters vanish
  float a = 0.55 + (1.0 - full) * 2.45;
  vec3 sun = normalize(vec3(sin(a), 0.22, cos(a)));
  float day = smoothstep(-0.06, 0.22, dot(g, sun)) * (0.45 + 0.65 * max(dot(g, sun), 0.0));
  day *= smoothstep(-0.12, 0.1, dot(n, sun));
  float seas = smoothstep(0.42, 0.66, noise(m * 1.7 + 4.0) * 0.7 + noise(m * 4.2) * 0.3);
  vec3 rock = mix(mix(uColorB, vec3(1.0), 0.55 * (1.0 - DULL)), mix(uColorA, uColorB, 0.55), seas * 0.75);
  rock *= 0.86 + 0.28 * noise(m * 16.0) + clamp(h * 1.6, -0.3, 0.12);
  vec3 c = mix(uColorA * 0.24, rock, day);
  // tool calls: survey lines sweep the surface
  float scan = TOOL * smoothstep(0.03, 0.0, abs(n.y - sin(t * 1.9) * 0.9));
  c = mix(c, uColorB, scan);
  c += TOOL * uColorB * smoothstep(0.02, 0.0, abs(fract(asin(m.y) * 3.0) - 0.5) - 0.0) * 0.4;
  c = mix(c, c * mix(uColorA, uColorB, day) * 1.5, BREAK * 0.75);
  c += pow(1.0 - n.z, 3.5) * mix(uColorA, uColorB, 0.4) * 0.5;
  o = lay(o, uColorB, exp(-max(r - 1.0, 0.0) * 13.0) * (0.08 + 0.22 * full) * smoothstep(-0.8, 0.8, dot(p, sun.xy) + full));
  o = lay(o, c, body * mix(0.72, 1.0, day));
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
    a: [0.337, 0.365, 0.518],
    b: [0.827, 0.847, 0.925],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.337, 0.361, 0.62],
    b: [0.902, 0.886, 0.973],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.165, 0.447, 0.675],
    b: [0.804, 0.965, 1],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.58, 0.376, 0.173],
    b: [1, 0.902, 0.69],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.314, 0.392, 0.557],
    b: [0.847, 0.902, 0.98],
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
 * Moon Phase: a cratered moon that fills from new to full with `progress`.
 * Without it the phases turn on their own; an error is an eclipse.
 */
export class OrbuxMoonPhase extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 36% 40%,#fff,var(--orbux-color-2,#e6e4f5) 38%,var(--orbux-color,#54588c) 68%,transparent 70%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-moon-phase')) {
  customElements.define('orbux-moon-phase', OrbuxMoonPhase);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-moon-phase': OrbuxMoonPhase;
  }
}
