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

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}
vec2 pen(float s) {
  vec2 q = vec2(sin(s * 1.9 + 0.6), sin(s * 2.7)) * vec2(0.72, 0.62);
  q = mix(q, q * rot(s * 0.35), 1.0);
  // streaming: handwriting, loop after loop across the page
  float line = mod(s * 0.3, 1.5);
  vec2 script = vec2(line - 0.75 + 0.2 * sin(s * 4.4), 0.46 * cos(s * 4.4) * (0.65 + 0.35 * sin(s * 1.7)));
  q = mix(q, script, STREAM);
  // tool calls: straight strokes between the points of a star
  float k = s * 1.1, n = floor(k), a = 1.5707963 + n * 2.5132741, b = a + 2.5132741;
  vec2 star = mix(vec2(cos(a), sin(a)), vec2(cos(b), sin(b)), smoothstep(0.0, 0.85, fract(k))) * 0.82;
  q = mix(q, star, TOOL);
  q = mix(q, vec2(cos(s * 1.4), sin(s * 1.4)) * 0.2, WAIT);
  return mix(q, vec2(cos(s * 1.7), sin(s * 1.7)) * 0.74, CALM);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float span = mix(3.6, 3.75, CALM);
  span = mix(span, 4.6, STREAM);
  float head = t * 1.5;
  vec2 a = pen(head);
  vec2 first = a;
  float light = 0.0, core = 0.0, young = 0.0;
  for (int i = 1; i <= 60; i++) {
    float age = float(i) / 60.0;
    vec2 b = pen(head - age * span);
    b += BREAK * 0.16 * (vec2(hash(vec3(float(i), floor(t * 9.0), 1.0)), hash(vec3(float(i), floor(t * 9.0), 2.0))) - 0.5);
    float d = seg(p, a, b).x;
    float jump = step(distance(a, b), 0.7);
    float fade = mix(pow(1.0 - age, 1.3), 1.0, CALM) * jump;
    float w = 0.018 + 0.018 * fade;
    float ink = smoothstep(w + px, w - px, d) * fade;
    if (ink > core) { core = ink; young = 1.0 - age; }
    light = max(light, exp(-d * 13.0) * fade);
    a = b;
  }
  vec3 c = mix(uColorA, uColorB, young);
  o = lay(o, mix(uColorA, uColorB, light * 0.5), light * 0.62 * (0.7 + ENERGY * 0.6));
  o = lay(o, mix(c, vec3(1.0), 0.45 * young * (1.0 - DULL)), core);
  float d = length(p - first);
  float tip = (1.0 - CALM);
  o = lay(o, uColorB, exp(-d * 11.0) * 0.9 * tip);
  o = lay(o, mix(uColorB, vec3(1.0), 0.8 * (1.0 - DULL)), smoothstep(0.05 + px, 0.05 - px, d) * tip);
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
    a: [0.353, 0.361, 0.651],
    b: [0.706, 0.675, 0.925],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.478, 0.239, 0.961],
    b: [1, 0.604, 0.902],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.439, 0.902],
    b: [0.294, 0.933, 0.847],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.878, 0.298, 0.039],
    b: [1, 0.773, 0.227],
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
 * Light Trail: a moving light that leaves its path behind, like a long exposure.
 * It writes while streaming and closes a circle when the work is done.
 */
export class OrbuxLightTrail extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:conic-gradient(transparent 20%,var(--orbux-color,#7a3df5),var(--orbux-color-2,#ffb3f0));mask:radial-gradient(circle,transparent 58%,#000 60% 66%,transparent 68%);border-radius:50%;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.4 + (this.#now[6] ?? 0) * 0.9;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-light-trail')) {
  customElements.define('orbux-light-trail', OrbuxLightTrail);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-light-trail': OrbuxLightTrail;
  }
}
