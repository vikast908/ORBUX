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

// A small sphere lit from the top left.
vec4 ball(vec4 o, vec2 q, float rad, vec3 dark, vec3 light) {
  float d = length(q) / rad, z = sqrt(max(0.0, 1.0 - d * d));
  float l = clamp(dot(vec3(q / rad, z), vec3(-0.46, 0.62, 0.63)), 0.0, 1.0);
  vec3 c = mix(dark, light, l) + pow(l, 18.0) * 0.5 * (1.0 - 0.7 * DULL);
  return lay(o, c, fill(length(q) - rad));
}

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  vec2 q = p * rot(0.42);
  float turn = t * 1.15;
  for (int pass = 0; pass < 3; pass++) {
    for (int i = 0; i < 17; i++) {
      float k = float(i), y = (k - 8.0) * 0.112;
      if (abs(q.y - y) > 0.24) continue;
      float phi = k * 0.52 + turn;
      float reach = 0.4 * sqrt(max(0.0, 1.0 - y * y * 0.62));
      float part = BREAK * 0.26 * smoothstep(-0.5, 0.9, y);
      vec2 a = vec2(sin(phi) * reach - part, y), b = vec2(-sin(phi) * reach + part, y);
      float za = cos(phi);
      float up = phi + 0.52, rn = 0.4 * sqrt(max(0.0, 1.0 - (y + 0.112) * (y + 0.112) * 0.62)), pn = BREAK * 0.26 * smoothstep(-0.5, 0.9, y + 0.112);
      vec2 a2 = vec2(sin(up) * rn - pn, y + 0.112), b2 = vec2(-sin(up) * rn + pn, y + 0.112);
      float on = pow(0.5 + 0.5 * sin(k * 0.8 - t * 2.4), 3.0) * (0.3 + 0.7 * ENERGY);
      on = mix(on, exp(-mod(t * 9.0 - k, 17.0) * 0.4), STREAM);
      on = mix(on, step(abs(mod(floor(t * 2.2) * 5.0, 17.0) - k), 0.5), TOOL);
      on = mix(on * (1.0 - 0.8 * WAIT), 0.8, DONE);
      if (pass == 1) {
        // the rung, one colour from each side
        vec2 d = seg(q, a, b);
        float cut0 = BREAK * step(abs(d.y - 0.5), 0.13 + 0.14 * smoothstep(-0.5, 0.9, y));
        vec3 c = d.y < 0.5 ? uColorA : uColorB;
        o = lay(o, uColorB, exp(-d.x * 24.0) * on * 0.5 * (1.0 - cut0));
        o = lay(o, mix(c, vec3(1.0), on * 0.65), fill(d.x - 0.017) * (1.0 - cut0) * (0.8 - 0.3 * WAIT));
        continue;
      }
      // the far strand on the first pass, the near one on the last
      float near = float(pass) * 0.5;
      for (int s = 0; s < 2; s++) {
        float side = float(s), z = side < 0.5 ? za : -za;
        if (step(0.0, z) != near) continue;
        vec2 c0 = side < 0.5 ? a : b, c1 = side < 0.5 ? a2 : b2;
        float depth = 0.5 + 0.5 * z;
        vec3 dark = side < 0.5 ? uColorA * 0.5 : mix(uColorA, uColorB, 0.45), light = side < 0.5 ? mix(uColorA, uColorB, 0.35) : mix(uColorB, vec3(1.0), 0.2);
        float fade = 0.5 + 0.5 * depth;
        if (i < 16) o = lay(o, mix(dark, light, 0.35 + 0.4 * depth), fill(seg(q, c0, c1).x - 0.026 * (0.7 + 0.5 * depth)) * fade);
        o = ball(o, q - c0, 0.045 + 0.022 * depth, dark, light);
      }
    }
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
    a: [0.325, 0.373, 0.62],
    b: [0.69, 0.745, 0.925],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.251, 0.314, 0.941],
    b: [0.525, 0.925, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.031, 0.502, 0.784],
    b: [0.4, 0.973, 0.8],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.8, 0.29, 0.063],
    b: [1, 0.816, 0.353],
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
 * DNA Helix: a turning double spiral of beads and rungs.
 * Rungs light in turn as text arrives, and the strands split on error.
 */
export class OrbuxDnaHelix extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-linear-gradient(20deg,var(--orbux-color,#3f55f0) 0 4%,transparent 5% 9%,var(--orbux-color-2,#7ff0ff) 10% 13%,transparent 14% 18%);clip-path:polygon(30% 4%,70% 4%,70% 96%,30% 96%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-dna-helix')) {
  customElements.define('orbux-dna-helix', OrbuxDnaHelix);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-dna-helix': OrbuxDnaHelix;
  }
}
