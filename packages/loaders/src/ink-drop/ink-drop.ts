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

float cloud(vec3 p) {
  float v = 0.0, a = 0.53;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv * 1.08 / (1.0 + uPose.z * 0.04 * sin(t * 1.4));
  float r = length(p);
  vec2 dir = p / max(r, 1e-4);
  vec2 q = p * 1.55;
  q.x -= uMove.y * t * 0.75;
  float curl = (1.0 + 0.9 * uMove.x) * (1.0 - 0.6 * uPose.x);
  vec2 w = vec2(cloud(vec3(q, t * 0.22)), cloud(vec3(q + 5.2, t * 0.2))) - 0.5;
  vec2 v = vec2(cloud(vec3(q + w * 2.6 * curl, t * 0.16 + 3.0)), cloud(vec3(q + w * 2.6 * curl + 8.3, t * 0.18))) - 0.5;
  float ink = cloud(vec3(q * 1.25 + v * 3.0 * curl, t * 0.12 + 9.0));

  // the body: an edge pushed about by the same flow that carries the pigment
  float bound = 0.66 + (v.x * 0.95 + w.y * 0.45) * curl;
  // streaming: drawn out into a plume
  bound = mix(bound, 0.95 - abs(p.y) * 1.75 + v.x * 1.1, uMove.y);
  bound = mix(bound, 0.72 + v.x * 0.16, uPose.x);
  // error: thrown outward in fingers
  bound += uPose.y * (smoothstep(0.45, 0.75, noise(vec3(dir * 3.4, 4.0))) * 0.62 - 0.3);
  float mass = smoothstep(0.0, 0.5, bound - mix(r, abs(p.x) * 0.35, uMove.y));
  // tool calls: separate puffs released on a turning ring
  float puffs = 0.0;
  for (int i = 0; i < 5; i++) {
    float k = float(i), age = fract(t * 0.32 + k * 0.2);
    float a = k * 1.2566 + t * 0.35;
    vec2 c = vec2(cos(a), sin(a)) * (0.16 + age * 0.48);
    float size = 0.10 + age * 0.26;
    puffs += smoothstep(size, size * 0.3, length(p + v * 0.55 - c)) * (1.0 - age * age * age) * 1.5;
  }
  mass = mix(mass, clamp(puffs, 0.0, 1.0), uMove.z);
  // waiting: thins to a loose ring
  float ring0 = exp(-pow((r - 0.56 + v.y * 0.3) * 6.5, 2.0));
  mass = mix(mass, ring0, uMove.w);

  float density = mass * mix(0.35 + 1.25 * smoothstep(0.28, 0.72, ink), 1.0, uPose.x * 0.6);
  float vein = 1.0 - smoothstep(0.0, 0.085, abs(ink - 0.5));
  vec3 outCol = mix(uColorB, uColorA, smoothstep(0.15, 0.95, density + v.y * 0.7));
  outCol = mix(outCol, uColorA * 0.55, smoothstep(0.85, 1.6, density) * 0.55);
  outCol = mix(outCol, mix(uColorB, vec3(1.0), 0.35), vein * mass * 0.55 * (1.0 - uPose.w));
  float alpha = clamp(density * 0.95 + vein * mass * 0.25, 0.0, 1.0);
  alpha *= 1.0 - smoothstep(0.72, 0.99, length(uv));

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
    a: [0.278, 0.298, 0.604],
    b: [0.643, 0.624, 0.878],
    move: [0.1, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.29, 0.196, 0.933],
    b: [1, 0.471, 0.741],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.435, 0.878],
    b: [0.337, 0.937, 0.875],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.886, 0.314, 0.059],
    b: [1, 0.776, 0.29],
    move: [0.5, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.357, 0.463, 0.667],
    b: [0.745, 0.827, 0.953],
    move: [0.2, 0, 0, 1],
    pose: [0, 0, 0.7, 0],
  },
  done: {
    a: [0.059, 0.58, 0.333],
    b: [0.486, 0.941, 0.616],
    move: [0.3, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.784, 0.086, 0.157],
    b: [1, 0.502, 0.322],
    move: [0.8, 0, 0, 0],
    pose: [0, 1, 0, 0],
  },
  cancelled: {
    a: [0.416, 0.424, 0.459],
    b: [0.659, 0.667, 0.698],
    move: [0.05, 0, 0, 0],
    pose: [0.7, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Ink Drop: pigment blooming in clear water. There is no shell or background, only
 * ink: it curls, trails, puffs, thins to a ring, or splashes with state.
 */
export class OrbuxInkDrop extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 45% 42%,var(--orbux-color-2,#ff7ab8),var(--orbux-color,#3b2bd9) 45%,transparent 68%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-ink-drop')) {
  customElements.define('orbux-ink-drop', OrbuxInkDrop);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-ink-drop': OrbuxInkDrop;
  }
}
