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

// Close enough to an ellipse's distance for soft edges.
float oval(vec2 p, vec2 b) {
  p += 0.00001;
  float k = length(p / b);
  return k * (k - 1.0) / length(p / (b * b));
}

// A small sphere lit from the top left.
vec4 ball(vec4 o, vec2 q, float rad, vec3 dark, vec3 light) {
  float d = length(q) / rad, z = sqrt(max(0.0, 1.0 - d * d));
  float l = clamp(dot(vec3(q / rad, z), vec3(-0.46, 0.62, 0.63)), 0.0, 1.0);
  vec3 c = mix(dark, light, l) + pow(l, 18.0) * 0.5 * (1.0 - 0.7 * DULL);
  return lay(o, c, fill(length(q) - rad));
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float flick0 = noise(vec3(t * 4.0, 1.0, 1.0)), power = 0.72 + 0.32 * flick0 * (0.5 + ENERGY);
  power = mix(power, 0.86 + 0.26 * sin(t * 6.0), STREAM);
  power = mix(power, 0.55 + 0.65 * exp(-fract(t * 1.4) * 2.5), TOOL);
  power = mix(power, 0.5 + 0.14 * sin(t * 1.5), WAIT);
  power = mix(power, 0.2 + 0.8 * step(0.5, noise(vec3(t * 9.0, 3.0, 1.0))), BREAK);
  power = mix(power, 1.08, DONE) * (1.0 - 0.93 * DULL);
  float swing = 0.07 * sin(t * 1.2) * (1.0 - 0.6 * DONE) + BREAK * 0.15 * sin(t * 4.0);
  // others far away when it is set free
  for (int i = 0; i < 6; i++) {
    float k = float(i), h = hash(vec3(k, 1.0, 7.0)), go = fract(t * (0.05 + 0.03 * h) + h * 3.0 + k * 0.17);
    vec2 v = p - vec2((k - 2.5) * 0.31 + 0.05 * sin(t * 0.6 + k), -0.95 + 1.9 * go);
    float s = 0.05 + 0.035 * h;
    o = lay(o, uColorB, exp(-length(v) * 15.0) * 0.5 * DONE);
    o = lay(o, mix(uColorA, uColorB, 0.5 + 3.0 * (s - v.y) * 0.8), fill(oval(v, vec2(s * 0.86, s))) * DONE);
  }
  float rise = 0.07 * DONE * (1.0 + 0.4 * sin(t * 1.3));
  vec2 pivot = vec2(0.0, 0.93);
  vec2 q = (p - pivot - vec2(0.0, rise)) * rot(-swing) + pivot;
  float glow = length((q - vec2(0.0, 0.05)) * vec2(1.0, 0.95));
  o = lay(o, mix(uColorA, uColorB, 0.55), exp(-max(glow - 0.5, 0.0) * 6.0) * 0.5 * power * smoothstep(1.0, 0.78, r));
  o = lay(o, uColorA * 0.55, fill(max(abs(q.x) - 0.008, abs(q.y - 0.8) - 0.13)) * (1.0 - DONE));
  // paper over hoops: each fold bulges a little
  vec2 c = q - vec2(0.0, 0.06), R = vec2(0.62, 0.54);
  float v0 = clamp(c.y / R.y, -1.0, 1.0);
  float folds = c.y * 19.0, fold = cos(fract(folds) * 6.2831853);
  float wide = R.x * pow(max(0.0, 1.0 - v0 * v0), 0.42) * (1.0 - 0.012 * fold);
  float d = max((abs(c.x) - wide) * 0.8, abs(c.y) - R.y * 0.955);
  float x = clamp(c.x / max(wide, 0.01), -1.0, 1.0), round0 = sqrt(max(0.0, 1.0 - x * x));
  float flame = exp(-length((c + vec2(0.0, 0.14)) * vec2(1.5, 1.15)) * 2.0);
  float lit = clamp((0.2 + 1.15 * flame) * power + 0.12 * round0, 0.0, 1.0);
  vec3 paper = mix(uColorA * 0.4, uColorA, smoothstep(0.0, 0.34, lit));
  paper = mix(paper, uColorB, smoothstep(0.28, 0.8, lit));
  paper = mix(paper, vec3(1.0), smoothstep(0.75, 1.15, lit) * 0.7);
  paper *= 0.88 - 0.12 * fold + 0.07 * noise(vec3(c * 40.0, 1.0));
  o = lay(o, paper, fill(d));
  // a branch in blossom painted on the paper
  vec2 g = vec2(asin(x) * 0.52, c.y);
  float twig = abs(g.y + 0.1 - 0.55 * g.x - 0.07 * sin(g.x * 9.0)) - 0.014 * (1.1 - g.x);
  float ink = fill(max(twig, abs(g.x) - 0.52));
  ink = max(ink, fill(max(abs(g.y - 0.02 - 1.3 * (g.x - 0.1)) - 0.009, abs(g.x - 0.18) - 0.09)));
  o = lay(o, uColorA * 0.24, ink * fill(d + 0.015) * 0.85);
  for (int i = 0; i < 5; i++) {
    float k = float(i), gx = -0.42 + 0.21 * k;
    vec2 v = g - vec2(gx, -0.1 + 0.55 * gx + 0.07 * sin(gx * 9.0) + 0.05 * (mod(k, 2.0) * 2.0 - 1.0));
    float a = atan(v.y, v.x) + k;
    float flower = length(v) - 0.055 * (0.72 + 0.28 * abs(cos(a * 2.5)));
    o = lay(o, mix(uColorA * 0.85, vec3(1.0), 0.12), fill(flower) * fill(d + 0.01) * 0.92);
    o = lay(o, mix(uColorB, vec3(1.0), 0.5), fill(length(v) - 0.014) * fill(d + 0.01));
  }
  o = lay(o, uColorA * 0.3, smoothstep(0.09, 0.0, abs(fract(folds + 0.5) - 0.5)) * fill(d) * 0.42);
  // wooden caps and tassel
  for (int i = 0; i < 2; i++) {
    float s = float(i) * 2.0 - 1.0;
    float cap = box(c - vec2(0.0, s * 0.53), vec2(0.24, 0.035), 0.012);
    o = lay(o, mix(uColorA * 0.22, uColorA * 0.75, smoothstep(0.2, -0.15, c.x)), fill(cap));
    o = lay(o, mix(uColorB, vec3(1.0), 0.15), line(c.y - s * 0.53, 0.006) * fill(cap + 0.01));
  }
  vec2 k = q - vec2(0.0, -0.5);
  k.x += 0.25 * swing * k.y * 4.0;
  o = lay(o, uColorA * 0.7, fill(max(abs(k.x) - 0.007, abs(k.y + 0.05) - 0.06)));
  o = ball(o, k + vec2(0.0, 0.12), 0.04, uColorA * 0.6, uColorB);
  float fringe = max(abs(k.x) - 0.042 - 0.08 * (-k.y - 0.15), abs(k.y + 0.27) - 0.125);
  o = lay(o, uColorA * (0.72 + 0.4 * cos(k.x * 190.0)), fill(fringe));
  o = lay(o, mix(uColorB, vec3(1.0), 0.1), line(k.y + 0.185, 0.011) * fill(fringe));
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
    a: [0.549, 0.373, 0.525],
    b: [0.949, 0.824, 0.769],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.847, 0.188, 0.11],
    b: [1, 0.816, 0.439],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.078, 0.439, 0.784],
    b: [0.635, 0.957, 0.933],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.824, 0.29, 0.031],
    b: [1, 0.878, 0.439],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.416, 0.424, 0.69],
    b: [0.878, 0.863, 1],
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
 * Paper Lantern: a glowing lantern swaying on a cord.
 * It flickers on error and floats up among others when done.
 */
export class OrbuxPaperLantern extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-linear-gradient(transparent 0 7%,#0003 8% 9%),radial-gradient(ellipse 37% 36% at 50% 47%,#fff,var(--orbux-color-2,#ffd27a) 34%,var(--orbux-color,#e0341a) 98%,transparent);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 0.7;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-paper-lantern')) {
  customElements.define('orbux-paper-lantern', OrbuxPaperLantern);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-paper-lantern': OrbuxPaperLantern;
  }
}
