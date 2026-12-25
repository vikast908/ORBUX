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

// A stand-in for a voice: loud and uneven while speaking, near silent otherwise.
float voice(float t) {
  float say = 0.35 + 0.65 * noise(vec3(t * 2.6, 1.0, 1.0)) * (0.55 + 0.45 * sin(t * 9.0));
  float v = 0.42 * ENERGY * say;
  v = mix(v, say, STREAM);
  v = mix(v, exp(-fract(t * 1.6) * 3.0), TOOL);
  v = mix(v, 0.1 + 0.06 * sin(t * 1.8), WAIT);
  return mix(v, 0.12, DONE) * (1.0 - DULL);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float v = voice(t);
  float push = v * 0.07 * sin(t * 26.0) + v * 0.05;
  float a = atan(p.x, p.y);
  o = lay(o, metal(sin(a + 2.2)), fill(r - 0.985));
  o = lay(o, uColorA * 0.22, line(r - 0.845, 0.012));
  float s = abs(fract(a / 6.2831853 * 8.0) - 0.5) / 8.0 * 6.2831853;
  vec2 screw = vec2(s * 0.91, r - 0.91);
  o = lay(o, uColorA * 0.2, fill(length(screw) - 0.038));
  o = lay(o, mix(uColorB, vec3(1.0), 0.3), fill(length(screw) - 0.027));
  o = lay(o, uColorA * 0.2, fill(abs(screw.x) - 0.005) * fill(length(screw) - 0.024));
  // rubber roll around the cone
  float roll = (r - 0.75 - push * 0.4) / 0.085;
  float hump = sqrt(max(0.0, 1.0 - roll * roll));
  float light = 0.5 + 0.5 * dot(normalize(p + 0.0001), vec2(-0.55, 0.83)) * -roll;
  o = lay(o, uColorA * 0.12, fill(r - 0.835));
  o = lay(o, mix(uColorA * 0.14, mix(uColorA, uColorB, 0.5), light * hump * 0.75), fill(r - 0.83));
  // the cone falls away toward the middle, so its lit side is the far one
  float R = 0.665 + push * 0.5, k = r / R;
  float far = 0.5 - 0.5 * dot(normalize(p + 0.0001), vec2(-0.55, 0.83));
  float ribs = 0.5 + 0.5 * cos(k * 46.0);
  vec3 cone = mix(uColorA * 0.36, mix(uColorA, uColorB, 0.42), far * (0.45 + 0.55 * k) + 0.12 * ribs * k);
  float wave = pow(0.5 + 0.5 * sin(r * 24.0 - t * 14.0), 4.0) * v;
  cone = mix(cone, mix(uColorB, vec3(1.0), 0.25), wave * 0.65);
  o = lay(o, cone, fill(r - R));
  o = lay(o, uColorA * 0.1, smoothstep(0.1, 0.0, abs(r - 0.3 - push)) * 0.6 * fill(r - R));
  float tear = 9.0;
  for (int i = 0; i < 3; i++) {
    float b = float(i) * 2.2 + 0.6;
    vec2 q = p * rot(-b);
    float jag = 0.035 * (abs(fract(q.x * 7.0) - 0.5) * 4.0 - 1.0);
    tear = min(tear, max(abs(q.y - jag) - 0.04 * (q.x - 0.27), max(0.28 - q.x, q.x - 0.64)));
  }
  o = lay(o, uColorA * 0.08, fill(tear) * BREAK);
  o = lay(o, uColorB, line(tear, 0.008) * BREAK * 0.8);
  // dust cap
  float cap = 0.265 + push;
  vec2 q = p / cap;
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  float l = clamp(dot(vec3(q, z), vec3(-0.44, 0.62, 0.65)), 0.0, 1.0);
  vec3 c = mix(uColorA * 0.42, mix(uColorA, uColorB, 0.85), l) + pow(l, 26.0) * 0.45 * (1.0 - DULL);
  o = lay(o, mix(c, uColorB, 0.35 * v), fill(r - cap));
  o = lay(o, uColorB, exp(-abs(r - cap) * 24.0) * (0.25 + 0.75 * v) * 0.7 * (1.0 - DULL));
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
    a: [0.349, 0.373, 0.533],
    b: [0.769, 0.796, 0.902],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.541, 0.247, 0.816],
    b: [0.941, 0.714, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.816, 0.188, 0.306],
    b: [1, 0.706, 0.604],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.322, 0.055],
    b: [1, 0.831, 0.439],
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
 * Speaker Cone: a round loudspeaker whose cone pumps with the voice.
 * It thumps once for each tool call and tears on error.
 */
export class OrbuxSpeakerCone extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color-2,#ffb0a0) 0 16%,#0006 18%,var(--orbux-color,#c23a4a) 22% 56%,#111 60% 74%,var(--orbux-color-2,#ffb0a0) 78%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-speaker-cone')) {
  customElements.define('orbux-speaker-cone', OrbuxSpeakerCone);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-speaker-cone': OrbuxSpeakerCone;
  }
}
