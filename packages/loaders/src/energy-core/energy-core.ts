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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float r = length(uv);
  float t = uTime;
  // sample noise on the direction vector, not the angle: atan has a seam
  vec2 dir = uv / max(r, 1e-4);
  float size = 0.36 * (1.0 + uPose.z * 0.05 * sin(t * 1.6) + 0.02 * sin(t * 3.0) * uMove.x);

  // corona: long filaments that lean and flicker as they travel outwards
  vec2 lean = dir * rot((r - size) * (0.9 + 0.8 * sin(t * 0.3)));
  float out1 = r * 2.4 - t * (0.7 + uMove.x);
  float coarse = noise(vec3(lean * 2.2, out1));
  float fine = noise(vec3(lean * 9.0, out1 * 1.4));
  float hair = noise(vec3(lean * 26.0, out1 * 0.8 + 4.0));
  float reach = 0.16 + 0.30 * uMove.x + 0.12 * uMove.y;
  reach *= mix(0.45 + 1.1 * coarse, 1.0, uPose.x);
  // error: flares burst from one side
  reach *= 1.0 + uPose.y * (1.6 * smoothstep(0.45, 0.8, noise(vec3(dir * 1.7, 6.0))) - 0.55);
  float fall = exp(-max(r - size, 0.0) / max(reach * 0.42, 0.02));
  float strands = mix(0.35 + 0.9 * fine * (0.5 + hair), 0.8, uPose.x);
  float corona = fall * strands;
  // tool calls: six beams, each carrying pulses away from the core
  float beams = pow(abs(cos(atan(uv.y, uv.x) * 3.0 + t * 0.35)), 26.0);
  float pulses = smoothstep(0.35, 0.0, abs(fract(r * 2.2 - t * 1.1) - 0.5)) * exp(-(r - size) * 1.5);
  corona = mix(corona, fall * 0.35 + beams * pulses * 1.25, uMove.z);
  corona *= 1.0 - smoothstep(0.78, 1.0, r);

  // the star itself: convection cells on a sphere, darkening at the limb
  vec2 q = uv / size;
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  vec3 s = vec3(q, z); s.xz *= rot(t * 0.25);
  float warp = noise(s * 2.6 + t * 0.2);
  float cells = noise(s * 5.5 + warp * 2.2 + vec3(0.0, 0.0, t * 0.35));
  float heat = mix(cells, 0.72, uPose.x * 0.7) * 0.75 + 0.45 * z;
  vec3 white = mix(uColorB, vec3(1.0, 0.98, 0.93), 0.88);
  vec3 star = mix(uColorA, uColorB, smoothstep(0.18, 0.55, heat));
  star = mix(star, white, smoothstep(0.5, 0.95, heat));
  star *= 1.0 - 0.65 * uPose.w;
  float disc = 1.0 - smoothstep(size - px, size + px, r);

  vec3 outCol = mix(uColorA, uColorB, smoothstep(0.25, 0.85, corona));
  outCol = mix(outCol, white, smoothstep(0.75, 1.3, corona));
  float alpha = clamp(corona * 1.15, 0.0, 1.0);
  outCol = mix(outCol, star, disc * (1.0 - uMove.w));
  alpha = mix(alpha, 1.0, disc);
  // waiting: eclipse. The disc goes dark and only the ring of light holds
  float limb = exp(-abs(r - size) * 26.0);
  outCol = mix(outCol, uColorA * 0.12, disc * uMove.w);
  outCol = mix(outCol, white, limb * uMove.w * (0.75 + 0.25 * sin(t * 1.6)));
  alpha = max(alpha, limb * uMove.w);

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
    a: [0.353, 0.247, 0.561],
    b: [0.718, 0.604, 0.878],
    move: [0.1, 0, 0, 0],
    pose: [0.6, 0, 0.6, 0],
  },
  thinking: {
    a: [0.761, 0.188, 0.604],
    b: [1, 0.702, 0.361],
    move: [0.5, 0, 0, 0],
    pose: [0, 0, 0.3, 0],
  },
  streaming: {
    a: [0.067, 0.447, 0.91],
    b: [0.49, 0.953, 1],
    move: [1, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.878, 0.337, 0.059],
    b: [1, 0.827, 0.361],
    move: [0.45, 0, 1, 0],
    pose: [0.3, 0, 0, 0],
  },
  waiting: {
    a: [0.373, 0.482, 0.69],
    b: [0.812, 0.878, 0.98],
    move: [0.4, 0, 0, 1],
    pose: [0.3, 0, 0.4, 0],
  },
  done: {
    a: [0.071, 0.627, 0.353],
    b: [0.651, 0.969, 0.714],
    move: [0.4, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.82, 0.102, 0.165],
    b: [1, 0.541, 0.239],
    move: [0.8, 0, 0, 0],
    pose: [0, 1, 0, 0],
  },
  cancelled: {
    a: [0.388, 0.396, 0.427],
    b: [0.663, 0.671, 0.702],
    move: [0.05, 0, 0, 0],
    pose: [0.8, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Energy Core: a boiling star with filament flares. It surges while streaming,
 * fires pulses for tool calls, goes into eclipse while waiting, and throws
 * lopsided flares on error. Supports a `progress` ring.
 */
export class OrbuxEnergyCore extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 50% 50%,#ffffff,var(--orbux-color-2,#ffb35c) 26%,var(--orbux-color,#c2309a) 52%,transparent 74%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-energy-core')) {
  customElements.define('orbux-energy-core', OrbuxEnergyCore);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-energy-core': OrbuxEnergyCore;
  }
}
