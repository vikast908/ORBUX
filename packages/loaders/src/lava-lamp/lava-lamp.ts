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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float w = mix(0.5, 0.25, smoothstep(-0.62, 0.74, p.y));
  float inside = fill(max(abs(p.x) - w, abs(p.y - 0.05) - 0.67));
  float heat = exp(-(p.y + 0.62) * 1.5);
  o = lay(o, mix(uColorA, uColorB, 0.25 + 0.35 * heat), inside * (0.24 + 0.3 * heat * (1.0 - 0.5 * WAIT)));
  // wax is one surface: every blob adds to the same field
  float f = 0.017 / pow(max(p.y + 0.74, 0.05), 2.0);
  vec2 slope = vec2(0.0, -f * 6.0);
  for (int i = 0; i < 8; i++) {
    float k = float(i), h = hash(vec3(k, 2.0, 1.0)), h2 = hash(vec3(k, 5.0, 1.0));
    float y = 0.06 + 0.58 * sin(t * (0.34 + 0.3 * h) + k * 2.4);
    y = mix(y, -0.75 + 1.6 * fract(t * 0.3 + k / 8.0), STREAM);
    y = mix(y, -0.5 + 0.1 * sin(t * 0.6 + k), WAIT);
    y = mix(y, -0.66, DONE);
    float room = mix(0.5, 0.25, smoothstep(-0.62, 0.74, y));
    vec2 c = vec2((h - 0.5) * 1.1 * room + 0.04 * sin(t * 0.7 + k), y);
    c += BREAK * 0.16 * (vec2(hash(vec3(k, floor(t * 8.0), 3.0)), hash(vec3(k, floor(t * 8.0), 4.0))) - 0.5);
    float size = (0.052 + 0.062 * h2) * (1.0 - 0.3 * BREAK);
    vec2 d = p - c;
    d.y *= 0.82;
    float add = size * size / (dot(d, d) + 0.001);
    f += add;
    slope -= d * add * 6.0;
  }
  float wax = smoothstep(0.92, 1.06, f) * inside;
  vec2 n = slope / max(length(slope), 0.001);
  float thick = smoothstep(1.0, 3.2, f);
  o = lay(o, uColorB, smoothstep(0.35, 1.0, f) * 0.3 * inside);
  vec3 c = mix(uColorA, uColorB, clamp(0.3 + 0.5 * thick + 0.45 * heat - 0.25 * n.y, 0.0, 1.0));
  float called = TOOL * smoothstep(0.24, 0.0, abs(p.y - 0.75 + 1.5 * fract(t * 0.7)));
  c = mix(c, vec3(1.0), 0.6 * called + 0.4 * (1.0 - thick) * pow(max(dot(-n, normalize(vec2(-0.6, 0.8))), 0.0), 6.0) * (1.0 - DULL));
  o = lay(o, c, wax);
  // glass, then the metal cap and base
  o = lay(o, mix(uColorB, vec3(1.0), 0.4), line(abs(p.x) - w, 0.008) * step(abs(p.y - 0.05), 0.67) * 0.7);
  o = lay(o, vec3(1.0), line(p.x + w * 0.72, 0.018) * smoothstep(-0.5, -0.2, p.y) * smoothstep(0.66, 0.4, p.y) * 0.4 * (1.0 - 0.6 * DULL));
  float baseW = 0.53 - 0.17 * smoothstep(-0.56, -0.76, p.y) + 0.15 * smoothstep(-0.76, -0.96, p.y);
  o = lay(o, metal(p.x / baseW), fill(max(abs(p.x) - baseW, abs(p.y + 0.76) - 0.2)));
  float capW = 0.27 - 0.09 * smoothstep(0.7, 0.92, p.y);
  o = lay(o, metal(p.x / capW), fill(max(abs(p.x) - capW, abs(p.y - 0.81) - 0.11)));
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
    a: [0.4, 0.376, 0.612],
    b: [0.765, 0.733, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.831, 0.165, 0.447],
    b: [1, 0.706, 0.42],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.482, 0.816],
    b: [0.392, 0.961, 0.863],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.824, 0.271, 0.059],
    b: [1, 0.827, 0.353],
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
 * Lava Lamp: glowing wax that rises, merges and splits in a glass lamp.
 * It streams upward with text and settles in the base when the work is done.
 */
export class OrbuxLavaLamp extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 50% 70%,var(--orbux-color-2,#ffb06b) 0 20%,var(--orbux-color,#e0337a) 24% 60%);clip-path:polygon(36% 4%,64% 4%,74% 96%,26% 96%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-lava-lamp')) {
  customElements.define('orbux-lava-lamp', OrbuxLavaLamp);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-lava-lamp': OrbuxLavaLamp;
  }
}
