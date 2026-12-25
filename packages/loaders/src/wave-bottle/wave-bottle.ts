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

float bottle(vec2 p) {
  float body = box(p - vec2(-0.14, 0.0), vec2(0.66, 0.46), 0.33);
  float neck = box(p - vec2(0.6, 0.0), vec2(0.19, 0.135), 0.03);
  float h = clamp(0.5 + 0.5 * (neck - body) / 0.13, 0.0, 1.0);
  return mix(neck, body, h) - 0.13 * h * (1.0 - h);
}
float swell(float x, float k, float amp) {
  return amp * (sin(x * (6.5 - k) + uTime * (1.5 + 0.35 * k) + k * 2.0) + 0.45 * sin(x * 13.0 - uTime * 2.1 + k));
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float d = bottle(p), in0 = fill(d + 0.03);
  float amp = 0.028 + 0.06 * ENERGY + 0.02 * STREAM + 0.055 * BREAK;
  amp *= (1.0 - 0.72 * DONE) * (1.0 - 0.8 * DULL);
  // wooden stand
  float legs = min(box(vec2(abs(p.x + 0.12) - 0.4, p.y + 0.52), vec2(0.05, 0.12), 0.02), box(p - vec2(-0.12, -0.62), vec2(0.56, 0.035), 0.015));
  o = lay(o, mix(uColorA * 0.3, mix(uColorA, vec3(0.62, 0.42, 0.28), 0.6 * (1.0 - DULL)), 0.45 + 2.4 * (p.y + 0.6)), fill(legs));
  // sky inside
  vec3 sky = mix(mix(uColorB, vec3(1.0), 0.35), mix(uColorA, uColorB, 0.62), smoothstep(-0.05, 0.5, p.y));
  sky = mix(sky, uColorA * 0.36, BREAK * 0.8);
  o = lay(o, sky, in0 * 0.72);
  float moon = length(p - vec2(-0.5, 0.2));
  o = lay(o, mix(uColorB, vec3(1.0), 0.75), (fill(moon - 0.075) + exp(-moon * 7.0) * 0.45) * in0 * (1.0 - BREAK) * (1.0 - 0.5 * DULL));
  float cl = noise(vec3(p.x * 3.4 - t * 0.14, p.y * 7.0, 2.0)) * 0.65 + noise(vec3(p.x * 8.0 - t * 0.2, p.y * 13.0, 5.0)) * 0.35;
  o = lay(o, mix(vec3(1.0), uColorA * 0.25, BREAK), smoothstep(0.52 - 0.14 * BREAK, 0.74, cl) * smoothstep(0.02, 0.24, p.y) * in0 * 0.75 * (1.0 - 0.5 * DULL));
  float flash0 = BREAK * step(0.74, hash(vec3(floor(t * 6.0), 2.0, 1.0)));
  float bolt = abs(p.x - 0.18 - 0.05 * (abs(fract(p.y * 5.5) - 0.5) * 4.0 - 1.0) + 0.2 * p.y) - 0.01;
  o = lay(o, mix(uColorB, vec3(1.0), 0.8), (fill(bolt) + 0.2) * flash0 * in0 * step(0.0, p.y));
  // four waves; the ship sails between the second and third
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    if (i == 2) {
      float sx = -0.13 + 0.09 * sin(t * 0.4), sy = -0.045 + swell(sx, 1.0, amp);
      float lean = 0.75 * (swell(sx + 0.07, 1.0, amp) - swell(sx - 0.07, 1.0, amp)) / 0.14;
      vec2 s = (p - vec2(sx, sy + 0.015)) * rot(-clamp(lean, -0.5, 0.5));
      float hull = max(max(abs(s.x) - 0.15 - 0.32 * s.y, s.y - 0.045 - 0.7 * s.x * s.x), -s.y - 0.045);
      float masts = min(min(abs(s.x + 0.012), abs(s.x - 0.078)) + step(0.31, s.y) * 0.02, abs(s.x + 0.1)) - 0.005;
      o = lay(o, uColorA * 0.25, fill(max(masts, max(-s.y, s.y - 0.33 + 0.4 * abs(s.x + 0.01)))) * in0);
      for (int j = 0; j < 3; j++) {
        float m = float(j), mx = -0.1 + 0.089 * m, tall = m == 1.0 ? 0.3 : 0.235;
        for (int n = 0; n < 2; n++) {
          float y0 = 0.07 + 0.105 * float(n) * tall / 0.3, hh = 0.046 * tall / 0.3;
          vec2 v = s - vec2(mx + 0.012, y0 + hh);
          float puff = 0.016 * (1.0 - v.y * v.y / (hh * hh)) * (0.6 + ENERGY);
          float sail = max(abs(v.x - puff * 0.5) - 0.036 + 0.007 * float(n), abs(v.y) - hh);
          sail = mix(sail, max(sail, 0.02 - length(v - vec2(0.01, 0.0))), BREAK);
          o = lay(o, mix(uColorB, vec3(1.0), 0.75 * (1.0 - DULL)) * (0.84 + 3.0 * v.x), fill(sail) * in0);
        }
      }
      float flag = max(abs(s.y - 0.345 - 0.008 * sin(s.x * 60.0 - t * 9.0)) - 0.015, abs(s.x - 0.022) - 0.034);
      o = lay(o, uColorA, fill(flag) * in0);
      o = lay(o, mix(uColorA * 0.45, vec3(0.45, 0.27, 0.17), 0.5 * (1.0 - DULL)) * (1.0 + 4.0 * s.y), fill(hull) * in0);
      o = lay(o, mix(uColorB, vec3(1.0), 0.4), line(s.y - 0.014, 0.006) * fill(hull + 0.008) * in0);
    }
    float y = 0.03 - 0.075 * k + swell(p.x, k, amp * (0.8 + 0.15 * k));
    vec3 c = mix(mix(uColorA, uColorB, 0.5), uColorA * 0.5, k / 3.0);
    c = mix(c, uColorA * 0.3, smoothstep(0.0, 0.42, y - p.y) * 0.6);
    float w = fill(p.y - y) * in0;
    o = lay(o, c, w * 0.94);
    float foam = smoothstep(0.05, 0.0, y - p.y) * smoothstep(0.35, 0.65, noise(vec3(p.x * 13.0 + t, p.y * 20.0, k)));
    o = lay(o, mix(uColorB, vec3(1.0), 0.6), max(line(p.y - y, 0.007), foam * clamp(amp * 14.0, 0.0, 1.0)) * w * 0.85);
    float called = TOOL * step(abs(mod(floor(t * 2.0), 4.0) - k), 0.5);
    o = lay(o, uColorB, smoothstep(0.1, 0.0, y - p.y) * w * called * 0.75);
  }
  // cork, then the glass over everything
  float cork = box(p - vec2(0.83, 0.0), vec2(0.075, 0.1 + 0.02 * (p.x - 0.83) * 6.0), 0.015);
  o = lay(o, mix(uColorA * 0.45, mix(uColorB, vec3(0.8, 0.6, 0.4), 0.55 * (1.0 - DULL)), 0.5 + 3.0 * p.y + 0.5 * (noise(vec3(p * 38.0, 1.0)) - 0.5)), fill(cork));
  o = lay(o, mix(uColorB, vec3(1.0), 0.45), line(d + 0.013, 0.015) * 0.85);
  o = lay(o, mix(uColorB, vec3(1.0), 0.55), fill(box(p - vec2(0.76, 0.0), vec2(0.028, 0.158), 0.02)) * 0.85);
  float hi = max(abs(d + 0.085) - 0.018, max(0.12 - p.y, abs(p.x + 0.25) - 0.4));
  o = lay(o, vec3(1.0), fill(hi) * 0.55 * (1.0 - 0.6 * DULL));
  o = lay(o, vec3(1.0), smoothstep(0.1, 0.0, abs(d + 0.05)) * smoothstep(-0.1, -0.42, p.y) * 0.22 * in0);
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
    a: [0.302, 0.396, 0.596],
    b: [0.776, 0.847, 0.941],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.102, 0.333, 0.722],
    b: [0.643, 0.839, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.486, 0.643],
    b: [0.624, 0.973, 0.933],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.58, 0.314, 0.11],
    b: [1, 0.878, 0.627],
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
 * Wave in a Bottle: the sea and a tiny ship inside glass.
 * The swell grows with work, breaks into a storm on error, and calms when done.
 */
export class OrbuxWaveBottle extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(transparent 48%,var(--orbux-color,#1668b0) 50%);border:3px solid var(--orbux-color-2,#a6e2ff);border-radius:34% 12% 12% 34%;box-sizing:border-box;clip-path:inset(18% 0);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-wave-bottle')) {
  customElements.define('orbux-wave-bottle', OrbuxWaveBottle);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-wave-bottle': OrbuxWaveBottle;
  }
}
