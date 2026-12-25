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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  // a globe with its top cut off
  float globe = max(r - 0.94, p.y - 0.68), in0 = fill(max(r - 0.915, p.y - 0.68));
  float level = 0.45 + 0.014 * sin(p.x * 9.0 + t * 2.4) * (0.4 + ENERGY) + BREAK * 0.05 * sin(p.x * 7.0 - t * 9.0);
  o = lay(o, mix(uColorB, vec3(1.0), 0.4), in0 * 0.12);
  vec3 water = mix(mix(uColorB, uColorA, 0.24) * 0.72, mix(uColorB, vec3(1.0), 0.18), smoothstep(-0.9, 0.5, p.y));
  float wet = in0 * fill(p.y - level);
  o = lay(o, water, wet * 0.82);
  float net = noise(vec3(p * 4.5, t * 0.6));
  o = lay(o, vec3(1.0), smoothstep(0.05, 0.0, abs(net - 0.5)) * wet * 0.16 * smoothstep(-0.9, 0.3, p.y) * (1.0 - 0.6 * DULL));
  // plants sway behind the fish
  for (int i = 0; i < 5; i++) {
    float k = float(i), x0 = i < 3 ? -0.55 + 0.11 * k : 0.38 + 0.13 * (k - 3.0);
    float tall = 0.5 + 0.28 * hash(vec3(k, 1.0, 1.0)), u = clamp((p.y + 0.78) / tall, 0.0, 1.0);
    float x = x0 + 0.1 * u * sin(t * 1.1 + k * 1.7 + u * 3.0);
    float leaf = max(abs(p.x - x) - 0.042 * sin(u * 2.9 + 0.2) , p.y + 0.78 - tall);
    o = lay(o, mix(uColorA * 0.3, mix(uColorB, uColorA, 0.35), 0.25 + 0.5 * u) * vec3(0.72, 1.0, 0.78), fill(leaf) * wet * 0.9);
  }
  // pebbles
  float bed = -0.66 + 0.04 * sin(p.x * 5.0);
  vec2 g = p * 15.0;
  g.x += 0.5 * mod(floor(g.y), 2.0);
  vec2 gd = fract(g) - 0.5;
  float ph = hash(vec3(floor(g), 1.0));
  vec3 stone = mix(uColorA * 0.6, mix(uColorB, vec3(1.0), 0.45), ph) * (0.72 + 0.7 * smoothstep(0.55, 0.0, length(gd - vec2(-0.12, 0.15))));
  o = lay(o, uColorA * 0.3, fill(p.y - bed) * in0);
  o = lay(o, stone, fill(p.y - bed) * in0 * smoothstep(0.52, 0.42, length(gd)));
  // the fish follows a loop and faces the way it swims
  float s = t * mix(0.75, 1.5, STREAM);
  s = mix(s, t * 2.8, BREAK);
  vec2 at = vec2(0.4 * sin(s), -0.08 + 0.13 * sin(s * 1.7 + 1.0));
  at = mix(at, vec2(0.12 * sin(t * 0.6), -0.14 + 0.05 * sin(t * 1.1)), WAIT);
  float way = cos(s);
  way = mix(way, sin(floor(t * 1.3) * 2.4) , TOOL);
  way = mix(way, 0.8, max(WAIT, DONE));
  at = mix(at, vec2(0.0, -0.05 + 0.05 * sin(t * 1.8)), DONE);
  float turn = (way < 0.0 ? -1.0 : 1.0) * max(sqrt(min(abs(way) * 2.5, 1.0)), 0.25);
  vec2 q = (p - at) * vec2(1.0 / turn, 1.0) / 1.22;
  q *= rot(-0.16 * sin(s * 1.7) * (1.0 - WAIT) - 0.2 * DULL);
  float beat = t * mix(5.0, 11.0, max(STREAM, BREAK)), wag = sin(beat);
  // flowing tail in two lobes
  vec2 tl = q + vec2(0.2, 0.0);
  float tu = clamp(-tl.x / 0.3, 0.0, 1.0);
  float ty = tl.y - 0.06 * sin(beat - tu * 2.6) * tu;
  float edge0 = 0.03 + 0.185 * pow(tu, 0.8), cleft = 0.1 * smoothstep(0.55, 1.0, tu);
  float tail = max(max(abs(ty) - edge0, cleft - abs(ty)), max(tl.x, -tl.x - 0.3));
  vec3 finC = mix(uColorA, mix(uColorA, vec3(1.0), 0.6), 0.25 + 0.6 * tu);
  o = lay(o, finC * (0.86 + 0.16 * cos(ty / max(edge0, 0.01) * 14.0)), fill(tail) * 0.88 * in0);
  float fin = max(q.y - 0.12 - 0.13 * sin(clamp((q.x + 0.17) / 0.3, 0.0, 1.0) * 2.6) - 0.012 * wag, max(abs(q.x + 0.02) - 0.15, -q.y));
  o = lay(o, finC * (0.88 + 0.14 * cos(q.x * 95.0)), fill(fin) * 0.92 * in0);
  float under = max(abs(q.x + 0.08 + 0.5 * (q.y + 0.12)) - 0.045, max(-q.y - 0.24, q.y));
  o = lay(o, finC * 0.86, fill(under) * 0.9 * in0);
  float d = oval(q, vec2(0.25, 0.16 + 0.03 * BREAK) * (q.x < 0.0 ? vec2(1.0, 0.95) : vec2(0.92, 1.0)));
  float l = clamp(0.5 + 3.2 * q.y, 0.0, 1.0);
  vec3 body = mix(mix(uColorA, vec3(1.0), 0.55 * (1.0 - DULL)), uColorA, smoothstep(0.05, 0.42, l));
  body = mix(body, uColorA * 0.72, smoothstep(0.7, 1.0, l));
  vec2 sc = vec2(q.x * 21.0, q.y * 21.0);
  sc.x += 0.5 * mod(floor(sc.y), 2.0);
  float scale = length(fract(sc) - vec2(0.8, 0.5));
  body = mix(body, mix(uColorA, vec3(1.0), 0.5), smoothstep(0.12, 0.0, abs(scale - 0.55)) * 0.45 * step(q.x, 0.07));
  body = mix(body, vec3(1.0), exp(-pow(length((q - vec2(0.03, 0.095)) * vec2(1.0, 3.0)) * 9.0, 2.0)) * 0.6 * (1.0 - DULL));
  o = lay(o, body, fill(d) * in0);
  o = lay(o, uColorA * 0.62, line(length((q - vec2(0.04, 0.0)) * vec2(1.0, 0.85)) - 0.095, 0.006) * step(0.07, q.x) * fill(d) * 0.7);
  vec2 pf = (q - vec2(0.0, -0.045)) * rot(0.65 + 0.35 * sin(beat * 0.6));
  o = lay(o, finC * 0.92, fill(oval(pf + vec2(0.07, 0.0), vec2(0.085, 0.036))) * in0);
  vec2 e = q - vec2(0.155, 0.04);
  o = lay(o, vec3(1.0), fill(length(e) - 0.046 - 0.012 * BREAK) * in0);
  o = lay(o, uColorA * 0.1, fill(length(e - vec2(0.008, 0.0)) - 0.03) * in0);
  o = lay(o, vec3(1.0), fill(length(e - vec2(0.018, 0.012)) - 0.01) * in0);
  o = lay(o, uColorA * 0.4, fill(abs(length(q - vec2(0.225, -0.028 + 0.03 * DONE)) - 0.02) - 0.006) * step(q.y, -0.028 + 0.06 * BREAK) * fill(d) * in0);
  for (int i = 0; i < 7; i++) {
    float k = float(i), h = hash(vec3(k, 1.0, 4.0)), go = fract(t * (0.2 + 0.15 * h) + h * 4.0);
    vec2 c = vec2(at.x + 0.25 * turn + 0.12 * (h - 0.5) + 0.03 * sin(go * 12.0 + k), mix(at.y, level, go));
    float b = length(p - c) - 0.013 - 0.02 * h;
    o = lay(o, vec3(1.0), (line(b, 0.005) * 0.9 + fill(b) * 0.25) * wet * step(h, 0.35 + ENERGY));
  }
  o = lay(o, mix(uColorB, vec3(1.0), 0.75), line(p.y - level, 0.01) * in0 * 0.8);
  // glass wall and lip
  o = lay(o, mix(uColorB, vec3(1.0), 0.45), line(globe + 0.012, 0.014) * 0.85);
  float lip = oval(p - vec2(0.0, 0.68), vec2(0.66, 0.055));
  o = lay(o, mix(uColorB, vec3(1.0), 0.6), line(lip, 0.012));
  float shine = abs(length(p) - 0.79) - 0.035;
  o = lay(o, vec3(1.0), fill(max(shine, abs(atan(p.y, p.x) - 2.55) - 0.27)) * 0.5 * (1.0 - 0.5 * DULL));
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
    a: [0.941, 0.502, 0.282],
    b: [0.706, 0.804, 0.941],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [1, 0.392, 0.078],
    b: [0.557, 0.831, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [1, 0.478, 0.063],
    b: [0.498, 0.941, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.91, 0.22, 0.047],
    b: [1, 0.878, 0.604],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.91, 0.478, 0.282],
    b: [0.69, 0.8, 0.949],
    move: [0.18, 0, 0, 1],
    pose: [0, 0, 0.6, 0],
  },
  done: {
    a: [0.071, 0.627, 0.376],
    b: [0.651, 0.957, 0.816],
    move: [0.3, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: { a: [0.816, 0.11, 0.165], b: [1, 0.69, 0.627], move: [0.8, 0, 0, 0], pose: [0, 1, 0, 0] },
  cancelled: {
    a: [0.4, 0.408, 0.447],
    b: [0.671, 0.678, 0.714],
    move: [0.05, 0, 0, 0],
    pose: [0.7, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Fish Bowl: a goldfish in a round bowl.
 * It drifts while waiting, darts while working, and panics on error.
 */
export class OrbuxFishBowl extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(ellipse 18% 11% at 52% 54%,var(--orbux-color,#ff6a1a) 0 98%,transparent),linear-gradient(transparent 22%,var(--orbux-color-2,#8fd6ff) 23%);border:3px solid var(--orbux-color-2,#8fd6ff);border-radius:50%;box-sizing:border-box;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-fish-bowl')) {
  customElements.define('orbux-fish-bowl', OrbuxFishBowl);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-fish-bowl': OrbuxFishBowl;
  }
}
