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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  // stacked rings, from the ground up, so the near side always covers the far side
  for (int i = 0; i < 22; i++) {
    float k = float(i) / 21.0, h = hash(vec3(float(i), 1.0, 2.0));
    float y = -0.8 + 1.5 * k;
    float wide = 0.05 + 0.8 * pow(k, 1.55);
    wide = mix(wide, 0.3 + 0.36 * k, DONE);
    wide *= 1.0 - 0.2 * WAIT;
    float sway = (0.1 * sin(t * 1.4 - k * 3.2) + 0.05 * sin(t * 2.3 - k * 6.0)) * (1.0 - k * 0.6) * (1.0 - DONE);
    sway += BREAK * 0.34 * (hash(vec3(float(i), floor(t * 5.0), 3.0)) - 0.5);
    vec2 d = p - vec2(sway, y);
    float flat0 = 0.24;
    vec2 e = d / vec2(wide, wide * flat0 + 0.012);
    float away = (length(e) - 1.0) * wide * mix(flat0, 1.0, abs(e.x) / max(length(e), 0.01));
    float a = atan(e.y, e.x);
    // streaks of dust wound round the ring
    float turn = a + t * (5.2 - 2.4 * k) + h * 6.0;
    float dust = noise(vec3(cos(turn) * 2.2, sin(turn) * 2.2, float(i) * 0.7));
    float gust = smoothstep(0.28, 0.72, dust);
    float near = smoothstep(0.35, -0.6, e.y);
    float w = (0.02 + 0.03 * k) * (0.6 + 0.8 * ENERGY) * (0.5 + dust);
    float ribbon = smoothstep(w + px, w * 0.25, abs(away));
    vec3 c = mix(uColorA, uColorB, clamp(0.12 + 0.55 * gust + 0.35 * near * e.x * -0.6 + 0.3 * k, 0.0, 1.0));
    float lit = STREAM * smoothstep(0.12, 0.0, abs(k - fract(t * 0.8)));
    c = mix(c, vec3(1.0), 0.65 * lit);
    float shown = 1.0 - max(0.85 * WAIT * step(mod(float(i), 3.0), 0.5), 0.92 * DONE * step(0.5, mod(float(i), 4.0)));
    o = lay(o, c, ribbon * (0.3 + 0.7 * near) * (0.35 + 0.65 * gust) * shown);
    // haze that fills the funnel
    o = lay(o, mix(uColorA, uColorB, 0.3 + 0.3 * k), smoothstep(1.0, 0.3, length(e)) * 0.13);
  }
  for (int i = 0; i < 11; i++) {
    float k = float(i), h = hash(vec3(k, 6.0, 2.0)), h2 = hash(vec3(k, 8.0, 2.0));
    float high = fract(h + t * 0.13), wide = 0.12 + 0.82 * pow(high, 1.4);
    float a = -t * (3.4 - 1.5 * high) + k * 2.1;
    vec2 c = vec2(cos(a) * wide, -0.8 + 1.5 * high + sin(a) * wide * 0.24);
    vec2 g = (p - c) * rot(a * 1.7);
    float size = (0.02 + 0.024 * h2) * (1.0 + 0.7 * TOOL);
    float front = 0.35 + 0.65 * step(sin(a), 0.0);
    o = lay(o, mix(uColorB, vec3(1.0), 0.55 * TOOL), fill(max(abs(g.x), abs(g.y) * 1.6) - size) * front * (1.0 - DONE) * (1.0 - 0.8 * WAIT));
  }
  float ground = noise(vec3(p.x * 5.0 - t * 1.5, p.y * 9.0, t * 0.6));
  o = lay(o, mix(uColorA, uColorB, 0.5), smoothstep(0.34, 0.0, length((p + vec2(0.0, 0.8)) * vec2(0.65, 2.3))) * smoothstep(0.25, 0.7, ground) * 0.75 * (1.0 - 0.7 * DONE));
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
    a: [0.337, 0.376, 0.549],
    b: [0.761, 0.804, 0.902],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.275, 0.314, 0.8],
    b: [0.753, 0.8, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.043, 0.471, 0.722],
    b: [0.573, 0.965, 0.933],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.659, 0.353, 0.11],
    b: [1, 0.859, 0.596],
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
 * Tornado: a spinning funnel of wind that carries dust and debris.
 * It tears apart on error and slows to calm air when the work is done.
 */
export class OrbuxTornado extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-linear-gradient(4deg,var(--orbux-color,#4a55c8) 0 5%,var(--orbux-color-2,#b6c6ff) 6% 10%);clip-path:polygon(6% 8%,94% 8%,58% 94%,46% 94%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.4 + (this.#now[6] ?? 0) * 1.0;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-tornado')) {
  customElements.define('orbux-tornado', OrbuxTornado);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-tornado': OrbuxTornado;
  }
}
