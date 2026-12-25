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
  vec2 c = vec2(0.0, 0.12), R = vec2(0.78, 0.27);
  vec2 q = p - c;
  // cushion
  float pad = oval(p + vec2(0.0, 0.67), vec2(0.6, 0.19));
  float fold = 0.5 + 0.5 * cos(p.x * 26.0);
  o = lay(o, mix(uColorA * 0.3, mix(uColorA, uColorB, 0.2), smoothstep(-0.86, -0.5, p.y) * (0.7 + 0.3 * fold)), fill(pad));
  o = lay(o, mix(uColorB, vec3(1.0), 0.1), line(p.y + 0.67 + 0.12 * sqrt(max(0.0, 1.0 - p.x * p.x / 0.36)), 0.012) * fill(pad) * 0.8);
  // hammered bronze outside
  float down = clamp(-q.y / 0.8, 0.0, 1.0);
  float wide = 0.78 * sqrt(max(0.0, 1.0 - pow(down, 2.6)));
  float shell = max(abs(q.x) - wide, max(q.y, -q.y - 0.73));
  float x = clamp(q.x / max(wide, 0.01), -1.0, 1.0);
  vec2 dent = vec2(asin(x) * 6.5, q.y * 11.0);
  dent.x += 0.5 * mod(floor(dent.y), 2.0);
  vec2 df = fract(dent) - 0.5;
  float hammer = smoothstep(0.5, 0.0, length(df)) * (df.x * -0.6 + df.y * 0.8);
  vec3 bronze = metal(x * 0.95) * (0.78 + 0.35 * smoothstep(-0.75, 0.0, q.y)) * (1.0 + 0.55 * hammer);
  o = lay(o, bronze, fill(shell));
  float carve = line(q.y + 0.2 - 0.09 * (1.0 - sqrt(max(0.0, 1.0 - x * x))) * -2.0 - 0.1, 0.008);
  o = lay(o, uColorA * 0.3, carve * fill(shell + 0.01) * 0.6);
  // rim, inside wall and water
  float rim = oval(q, R);
  o = lay(o, mix(metal(q.x / 0.78), mix(uColorB, vec3(1.0), 0.35), 0.35), fill(rim));
  o = lay(o, mix(uColorA * 0.26, mix(uColorA, uColorB, 0.5), smoothstep(-0.3, 0.25, q.y)), fill(oval(q, R - vec2(0.045, 0.026))));
  vec2 w = (q + vec2(0.0, 0.035)) / vec2(0.69, 0.205);
  float wr = length(w), wa = atan(w.y, w.x);
  float in0 = fill((wr - 1.0) * 0.205);
  // rings cross four-sided standing waves, as real bowls make
  float still = 1.0 - 0.95 * DONE;
  float ringw = sin(wr * 26.0 - t * 7.0), stand = cos(wa * 8.0) * sin(wr * 30.0) * sin(t * 11.0);
  float rough = BREAK * (noise(vec3(w * 7.0, t * 6.0)) - 0.5) * 2.6;
  float h = (ringw * 0.55 + stand * smoothstep(0.25, 0.95, wr) * 1.2 + rough) * (0.18 + 1.05 * v) * still;
  vec3 water = mix(uColorA * 0.72, mix(uColorA, uColorB, 0.62), clamp(0.45 + 0.42 * h + 0.35 * w.y, 0.0, 1.0));
  water = mix(water, vec3(1.0), smoothstep(0.42, 0.95, h) * 0.75 * (1.0 - 0.7 * DULL));
  float glint = exp(-pow(length((w - vec2(-0.28, 0.25)) * vec2(1.0, 1.7)) * 2.1, 2.0));
  water = mix(water, mix(uColorB, vec3(1.0), 0.6), glint * (0.3 + 0.55 * DONE));
  o = lay(o, water, in0);
  o = lay(o, vec3(1.0), line(wr - 0.985, 0.012) * 0.35 * in0);
  // drops leap off the crests
  for (int i = 0; i < 14; i++) {
    float k = float(i), j = hash(vec3(k, 2.0, 6.0)), slot = t * (1.1 + 0.6 * j) + j * 7.0, go = fract(slot);
    float a = hash(vec3(k, floor(slot), 1.0)) * 6.28, far = 0.3 + 0.55 * hash(vec3(k, floor(slot), 2.0));
    vec2 at = c + vec2(cos(a) * 0.69, sin(a) * 0.205) * far;
    float high = (0.16 + 0.42 * v + 0.2 * TOOL) * (0.5 + j) * 4.0 * go * (1.0 - go);
    float on = step(0.42 - 0.35 * max(STREAM, TOOL), j) * smoothstep(0.12, 0.35, v + 0.5 * TOOL + 0.5 * BREAK) * still * (1.0 - WAIT);
    o = ball(o, p - at - vec2(0.0, high), 0.026 * on * (0.6 + 0.6 * j) + 0.0001, mix(uColorA, uColorB, 0.35), mix(uColorB, vec3(1.0), 0.5));
  }
  // mallet riding the rim
  float ma = -t * mix(1.3, 2.4, STREAM), rest = max(max(DONE, WAIT), DULL);
  vec2 foot = c + vec2(cos(ma) * 0.76, sin(ma) * 0.26);
  foot = mix(foot, c + vec2(0.62, 0.17), rest);
  vec2 head = foot + vec2(0.05 + 0.08 * cos(ma) * (1.0 - rest), 0.47);
  vec2 l = seg(p, foot, head);
  float side = (p - mix(foot, head, l.y)).x;
  vec3 wood = mix(uColorA * 0.45, mix(uColorA, uColorB, 0.55), smoothstep(0.04, -0.04, side));
  o = lay(o, mix(wood, uColorA * 0.35, step(l.y, 0.42) * 0.75), fill(l.x - 0.034 - 0.018 * smoothstep(0.45, 0.4, l.y)));
  float hum = exp(-abs(rim) * 16.0) * v * 0.7;
  o = lay(o, uColorB, hum * step(-0.02, rim) * smoothstep(-0.3, 0.05, q.y));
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
    a: [0.416, 0.424, 0.541],
    b: [0.831, 0.839, 0.902],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.643, 0.4, 0.11],
    b: [1, 0.894, 0.667],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.11, 0.486, 0.604],
    b: [0.698, 0.973, 0.933],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.737, 0.298, 0.063],
    b: [1, 0.839, 0.463],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.38, 0.471, 0.62],
    b: [0.812, 0.867, 0.949],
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
 * Singing Bowl: a bronze bowl whose water dances with sound.
 * A mallet circles the rim, and the water goes still when done.
 */
export class OrbuxSingingBowl extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(ellipse 40% 14% at 50% 40%,var(--orbux-color-2,#ffe2a6) 0 98%,transparent),radial-gradient(ellipse 44% 44% at 50% 42%,var(--orbux-color,#a8681c) 0 98%,transparent);clip-path:inset(28% 0 0 0);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-singing-bowl')) {
  customElements.define('orbux-singing-bowl', OrbuxSingingBowl);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-singing-bowl': OrbuxSingingBowl;
  }
}
