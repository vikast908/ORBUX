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

// Close enough to an ellipse's distance for soft edges.
float oval(vec2 p, vec2 b) {
  p += 0.00001;
  float k = length(p / b);
  return k * (k - 1.0) / length(p / (b * b));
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

float bulb(vec2 p) {
  // a round top that narrows into the neck
  float neck = 0.24 + 0.36 * pow(smoothstep(-0.52, 0.12, p.y), 1.6);
  return p.y > 0.24 ? length(p - vec2(0.0, 0.24)) - 0.62 : max(abs(p.x) - max(neck, 0.24) - 0.02, -p.y - 0.52);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float beat = noise(vec3(t * 5.0, 1.0, 1.0)), spark = noise(vec3(t * 13.0, 4.0, 1.0));
  float power = 0.55 + 0.7 * smoothstep(0.35, 0.7, beat) * (0.4 + ENERGY);
  power = mix(power, 0.78 + 0.22 * sin(t * 6.0), STREAM);
  power = mix(power, 0.25 + 0.85 * step(0.4, fract(t * 1.8)), TOOL);
  power = mix(power, 0.24 + 0.1 * sin(t * 1.6), WAIT);
  power = mix(power, 0.2 * step(0.72, spark), BREAK);
  power = mix(power, 1.15, DONE) * (1.0 - 0.96 * DULL);
  float d = bulb(p);
  vec2 heart = p - vec2(0.0, 0.2);
  o = lay(o, uColorB, exp(-max(length(heart) - 0.45, 0.0) * 4.6) * 0.42 * power * smoothstep(1.02, 0.7, r));
  float inside = fill(d);
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.3 * p.y), inside * (0.15 + 0.12 * smoothstep(-0.2, 0.0, d)));
  o = lay(o, mix(uColorB, vec3(1.0), 0.25), exp(-length(heart) * 2.7) * inside * clamp(power, 0.0, 1.2) * 0.95);
  // glass stem and the two wires
  vec3 wire = mix(uColorA * 0.45, uColorB, 0.35);
  o = lay(o, mix(uColorB, vec3(1.0), 0.3), fill(max(abs(p.x) - 0.05 - 0.05 * smoothstep(-0.3, -0.5, p.y), abs(p.y + 0.33) - 0.2)) * 0.4);
  float x = abs(p.x);
  o = lay(o, wire, fill(min(seg(vec2(x, p.y), vec2(0.045, -0.4), vec2(0.07, -0.12)).x, seg(vec2(x, p.y), vec2(0.07, -0.12), vec2(0.27, 0.2)).x) - 0.013) * inside);
  // the filament: a coil, seen side on
  float coil = p.y - 0.21 - 0.055 * sin(p.x * 62.0) - 0.05 * cos(p.x * 5.8);
  float snapped = BREAK * step(abs(p.x - 0.03), 0.07);
  float on = step(x, 0.27) * (1.0 - snapped) * inside;
  float hot = clamp(power + STREAM * 0.6 * exp(-pow((p.x - 0.32 * sin(t * 4.0)) * 9.0, 2.0)), 0.0, 1.0);
  o = lay(o, uColorB, exp(-abs(p.y - 0.23) * 13.0) * smoothstep(0.4, 0.22, x) * hot * 0.9 * inside);
  o = lay(o, mix(wire, vec3(1.0), hot), fill(abs(coil) * 0.3 - 0.013) * on);
  // error: soot on the glass and splinters
  o = lay(o, uColorA * 0.12, BREAK * inside * smoothstep(0.35, 0.8, noise(vec3(p * 4.0, 2.0)) + 0.25 * p.y) * 0.7);
  for (int i = 0; i < 7; i++) {
    float k = float(i), h = hash(vec3(k, 1.0, 6.0)), age = fract(t * 0.55 + h);
    vec2 v = vec2(cos(k * 0.9), sin(k * 0.9)) * (0.2 + 0.62 * age) + vec2(0.0, 0.2);
    vec2 g = (p - v) * rot(age * 5.0 + k);
    o = lay(o, mix(uColorB, vec3(1.0), 0.5), fill(abs(g.x) + abs(g.y) * 0.5 - 0.03) * BREAK * (1.0 - age));
  }
  o = lay(o, mix(uColorB, vec3(1.0), 0.45), line(d, 0.011) * 0.8);
  vec2 s = (p - vec2(-0.33, 0.5)) * rot(-0.75);
  o = lay(o, vec3(1.0), fill(oval(s, vec2(0.16, 0.05))) * 0.65 * (1.0 - 0.6 * DULL));
  // screw base
  float thread = 0.2 + 0.018 * cos(p.y * 72.0 + p.x * 4.0);
  o = lay(o, metal(p.x / 0.22) * (0.75 + 0.35 * cos(p.y * 72.0 + p.x * 4.0)), fill(max(x - thread, abs(p.y + 0.67) - 0.17)));
  o = lay(o, uColorA * 0.25, fill(max(x - 0.2 + 0.9 * max(-p.y - 0.84, 0.0), abs(p.y + 0.89) - 0.055)));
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
    a: [0.478, 0.455, 0.557],
    b: [0.894, 0.863, 0.769],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.941, 0.541, 0.071],
    b: [1, 0.894, 0.557],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.059, 0.561, 0.847],
    b: [0.714, 0.984, 1],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.878, 0.353, 0.039],
    b: [1, 0.835, 0.282],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.435, 0.502, 0.659],
    b: [1, 0.878, 0.659],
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
 * Lightbulb: a glass bulb with a live filament.
 * It flickers while thinking, is fully lit when done, and pops on error.
 */
export class OrbuxLightbulb extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 50% 40%,#fff,var(--orbux-color-2,#ffe28a) 22%,var(--orbux-color,#f0901a) 44%,transparent 48%),linear-gradient(transparent 74%,#8a8a96 75% 94%,transparent 95%);background-size:100% 100%,36% 100%;background-position:center;background-repeat:no-repeat;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-lightbulb')) {
  customElements.define('orbux-lightbulb', OrbuxLightbulb);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-lightbulb': OrbuxLightbulb;
  }
}
