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

vec2 script(float u, float now) {
  return vec2(0.05 * (u - now) - 0.13 * sin(u), -0.38 + 0.2 * cos(u) + 0.03 * sin(u * 0.37));
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float now = t * 3.4;
  vec2 tip = script(now, now) + vec2(0.16, 0.0);
  vec3 ink = mix(uColorA, uColorB, 0.22);
  float d = 9.0, wet = 0.0;
  if (p.y < 0.0) {
    vec2 last = tip;
    for (int i = 1; i < 44; i++) {
      float u = now - float(i) * 0.42;
      vec2 at = script(u, now) + vec2(0.16, 0.0);
      // down strokes press harder than up strokes
      float w = 0.013 + 0.017 * smoothstep(-0.4, 0.9, sin(u));
      float s = seg(p, last, at).x - w;
      if (s < d) { d = s; wet = exp(-float(i) * 0.12); }
      last = at;
    }
  }
  float fade = smoothstep(-0.9, -0.5, p.x);
  o = lay(o, ink, fill(d) * fade);
  o = lay(o, mix(uColorB, vec3(1.0), 0.35), fill(d + 0.012) * wet * 0.65 * fade);
  float under = seg(p, vec2(-0.55, -0.7), vec2(-0.55 + 0.95 * smoothstep(0.0, 0.7, fract(t * 1.1)), -0.68)).x - 0.018;
  o = lay(o, uColorB, fill(under) * TOOL);
  for (int i = 0; i < 6; i++) {
    float k = float(i), h = hash(vec3(k, 3.0, 1.0));
    vec2 c = vec2(-0.45 + 0.17 * k, -0.42 + 0.3 * (h - 0.5));
    vec2 v = p - c;
    float grow = 0.05 + 0.1 * h * (0.75 + 0.25 * sin(t * 1.4 + k));
    float blot = length(v) - grow - 0.012 * sin(atan(v.y, v.x) * 3.0 + k * 3.0) - 0.008 * sin(atan(v.y, v.x) * 7.0 + k);
    o = lay(o, mix(uColorA * 0.75, uColorB, 0.35 * smoothstep(-0.02, -0.08, blot) * step(v.x, v.y)), fill(blot) * BREAK);
  }
  // the pen, drawn along its own length from the tip
  float lift = max(DONE, 0.45 * WAIT) + 0.4 * DULL;
  vec2 q = p - tip - lift * vec2(0.03, 0.12);
  o = lay(o, uColorA * 0.2, smoothstep(0.1, 0.0, length((p - tip - vec2(0.08 + 0.05 * lift, 0.0)) * vec2(0.8, 2.6))) * 0.35);
  q *= rot(-1.0 - 0.05 * sin(now));
  float x = q.x, y = q.y;
  float barrel = 0.112 * sqrt(clamp((1.12 - x) / 0.1, 0.0, 1.0));
  o = lay(o, mix(uColorA * 0.55, mix(uColorA, uColorB, 0.55), smoothstep(-0.1, 0.09, y)), fill(max(abs(y) - barrel, abs(x - 0.83) - 0.29)));
  o = lay(o, vec3(1.0), fill(max(abs(y - 0.055) - 0.012, abs(x - 0.82) - 0.2)) * 0.55 * (1.0 - 0.6 * DULL));
  o = lay(o, uColorA * 0.28 + uColorB * 0.25 * smoothstep(0.0, 0.07, y), fill(max(abs(y) - 0.078 - 0.02 * smoothstep(0.34, 0.54, x), abs(x - 0.44) - 0.12)));
  o = lay(o, metal(y / 0.12), fill(max(abs(y) - 0.12, abs(x - 0.56) - 0.022)));
  float nib = 0.108 * pow(sin(clamp(x / 0.25, 0.0, 1.0) * 1.5707963), 1.25) - 0.035 * smoothstep(0.24, 0.36, x);
  float nd = max(abs(y) - nib, max(-x, x - 0.35));
  o = lay(o, mix(metal(y / 0.1), uColorB, 0.35), fill(nd));
  o = lay(o, uColorA * 0.25, (fill(max(abs(y) - 0.005, abs(x - 0.11) - 0.11)) + fill(length(q - vec2(0.225, 0.0)) - 0.02)) * fill(nd));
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
    a: [0.329, 0.373, 0.596],
    b: [0.769, 0.804, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.204, 0.275, 0.863],
    b: [0.706, 0.769, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.455, 0.769],
    b: [0.525, 0.941, 0.902],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.753, 0.267, 0.055],
    b: [1, 0.816, 0.4],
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
 * Fountain Pen: a nib laying down loops of wet ink.
 * It blots on error and lifts off the page when the work is done.
 */
export class OrbuxFountainPen extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(60deg,transparent 47%,var(--orbux-color,#2a44d8) 48% 56%,transparent 57%),linear-gradient(transparent 70%,var(--orbux-color-2,#9fb4ff) 71% 75%,transparent 76%);border-radius:50%;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 1.0;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-fountain-pen')) {
  customElements.define('orbux-fountain-pen', OrbuxFountainPen);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fountain-pen': OrbuxFountainPen;
  }
}
