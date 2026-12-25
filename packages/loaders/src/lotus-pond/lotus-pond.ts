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

// A pointed petal growing up from the origin.
vec2 petal(vec2 q, float len, float wide) {
  float u = q.y / len;
  float w = wide * pow(max(sin(clamp(u, 0.0, 1.0) * 2.75 + 0.18), 0.0), 0.85) * (1.0 - 0.25 * u);
  w *= smoothstep(1.0, 0.78, u) * 0.75 + 0.25;
  return vec2(max(abs(q.x) - w * step(u, 1.0) * sqrt(clamp((1.0 - u) * 5.0, 0.0, 1.0)), max(-q.y, q.y - len)), u);
}
vec4 bloom(vec4 o, vec2 p, float open, float shown) {
  for (int row = 0; row < 3; row++) {
    float j = float(row), n = 7.0 - j;
    float len = 0.72 - 0.115 * j, wide = 0.125 - 0.005 * j;
    // the outer pair first, so the middle petal ends on top
    for (int i = 0; i < 7; i++) {
      float k = float(i);
      if (k > n - 0.5) continue;
      float slot = floor(k * 0.5), s = mod(k, 2.0) < 0.5 ? -1.0 : 1.0;
      float place = ((n - 1.0) * 0.5 - slot) * s;
      if (k > n - 1.5 && mod(n, 2.0) > 0.5) place = 0.0;
      float a = place / ((n - 1.0) * 0.5) * mix(0.17, 1.42 - 0.25 * j, open);
      a += 0.025 * sin(uTime + k + j);
      float h = hash(vec3(k, j, 5.0)), fallen = BREAK * step(0.6, h);
      vec2 q = p * rot(a);
      float squash = mix(1.0, 0.86, open * (1.0 - abs(a) * 0.4));
      vec2 d = petal(q, len * squash * (1.0 - 0.12 * abs(a) * open), wide * mix(0.85, 1.12, open));
      float u = clamp(d.y, 0.0, 1.0);
      vec3 c = mix(mix(uColorB, vec3(1.0), 0.5 * (1.0 - DULL)), mix(uColorB, uColorA, 0.35), smoothstep(0.1, 0.55, u));
      c = mix(c, uColorA, smoothstep(0.42, 1.05, u) * 0.85);
      c *= 0.84 + 0.1 * j - 0.1 * q.x / wide;
      c = mix(c, uColorA, smoothstep(0.35, 0.9, cos(q.x / wide * 17.0)) * 0.13 * u);
      o.rgb *= 1.0 - mix(0.1, 0.32, open) * smoothstep(0.05, 0.0, d.x) * shown * (1.0 - fallen);
      o = lay(o, c, fill(d.x) * shown * (1.0 - fallen));
      o = lay(o, mix(uColorB, vec3(1.0), 0.55), line(d.x + 0.004, 0.005) * shown * 0.75 * (1.0 - fallen));
    }
    if (row == 1) {
      float core = exp(-length((p - vec2(0.0, 0.13)) * vec2(0.8, 1.0)) * 6.0) * open;
      o = lay(o, mix(vec3(1.0, 0.86, 0.35), uColorB, 0.35 + 0.65 * DULL), core * shown * (0.55 + 0.45 * DONE));
    }
  }
  return o;
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float open = mix(0.46 + 0.42 * ENERGY + 0.08 * sin(t * 0.9), 0.0, WAIT);
  open = mix(open, 1.0, max(DONE, 0.65 * STREAM));
  open = mix(open, 0.22, DULL);
  float line0 = -0.4;
  vec2 w = vec2(p.x, (p.y + 0.52) / 0.3);
  float wr = length(w);
  float pond = fill((wr - 0.95) * 0.3);
  vec3 water = mix(uColorA * 0.3, mix(uColorA, uColorB, 0.45), smoothstep(-0.95, 0.4, p.y * 1.4)) ;
  float rip = sin(wr * 25.0 - t * mix(2.2, 5.5, max(STREAM, TOOL)));
  float hit = TOOL * exp(-pow((wr - fract(t * 1.1) * 1.1) * 9.0, 2.0));
  float amp = 0.25 + 0.5 * ENERGY + 0.4 * BREAK;
  water = mix(water, mix(uColorB, vec3(1.0), 0.25), smoothstep(0.5, 1.0, rip) * amp * 0.55 + hit * 0.75);
  o = lay(o, water, pond * 0.95);
  // its reflection, then pads, then the flower
  vec4 clear0 = vec4(0.0);
  vec2 m = vec2(p.x + 0.02 * sin(p.y * 40.0 + t * 2.0), (line0 - p.y) * 2.3 + 0.02);
  if (p.y < line0 && pond > 0.0) clear0 = bloom(clear0, m, open, 1.0);
  o = lay(o, clear0.rgb * 0.7, clear0.a * 0.35 * pond);
  o = lay(o, mix(uColorB, vec3(1.0), 0.3), line((wr - 0.95) * 0.3, 0.007) * 0.8);
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    vec2 c = i == 0 ? vec2(-0.56, -0.46) : i == 1 ? vec2(0.58, -0.5) : i == 2 ? vec2(-0.3, -0.66) : vec2(0.02, -0.44);
    float size = i == 3 ? 0.42 : 0.23 - 0.03 * k;
    c.y += 0.007 * sin(t * 1.3 + k * 2.0);
    vec2 v = (p - c) / vec2(1.0, 0.32);
    float a = atan(v.y, v.x), rad = length(v);
    float notch = i == 3 ? 9.0 : abs(sin((a - 1.0 - k * 2.0) * 0.5)) * rad - 0.03;
    float d = max((rad - size) * 0.45, -notch * 0.5);
    vec3 leaf = mix(uColorA * 0.38, mix(uColorA, uColorB, 0.5), 0.3 + 0.45 * smoothstep(0.0, size, rad)) * mix(vec3(1.0), vec3(0.55, 1.05, 0.72), 1.0 - DULL);
    leaf = mix(leaf, mix(uColorB, vec3(1.0), 0.1), smoothstep(0.86, 1.0, cos(a * 9.0)) * 0.3);
    o = lay(o, uColorA * 0.15, fill((length((p - c + vec2(0.0, 0.025)) / vec2(1.0, 0.32)) - size) * 0.45) * 0.55);
    o = lay(o, leaf, fill(d));
  }
  vec2 f = p - vec2(0.0, line0 - 0.02 + 0.008 * sin(t * 1.3));
  o = lay(o, uColorB, exp(-length((f - vec2(0.0, 0.3)) * vec2(0.9, 1.0)) * 3.4) * (0.16 + 0.4 * DONE) * smoothstep(1.0, 0.72, r) * (1.0 - DULL));
  o = bloom(o, f, open, 1.0);
  for (int i = 0; i < 5; i++) {
    float k = float(i), h = hash(vec3(k, 3.0, 2.0)), go = fract(t * 0.3 + h);
    vec2 v = (p - vec2((h - 0.5) * 1.1 + 0.1 * sin(go * 6.0 + k), 0.25 - 0.75 * go)) * rot(go * 4.0 + k);
    o = lay(o, mix(uColorA, uColorB, 0.55), fill(oval(v, vec2(0.075, 0.036))) * BREAK * sin(go * 3.14159265));
    vec2 s = p - vec2(0.75 * sin(k * 2.1 + t * 0.3), 0.15 + 0.5 * h + 0.06 * sin(t + k * 2.0));
    float glow = length(s);
    o = lay(o, mix(uColorB, vec3(1.0), 0.4), (exp(-glow * 30.0) * 0.8 + fill(glow - 0.011)) * (0.5 + 0.5 * sin(t * 2.4 + k * 2.0)) * (1.0 - DULL) * max(STREAM, max(DONE, 0.6 * ENERGY)));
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
    a: [0.478, 0.392, 0.722],
    b: [0.886, 0.863, 0.98],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.831, 0.184, 0.525],
    b: [1, 0.824, 0.918],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.094, 0.471, 0.784],
    b: [0.749, 0.957, 0.973],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.824, 0.329, 0.102],
    b: [1, 0.886, 0.643],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.361, 0.447, 0.706],
    b: [0.839, 0.878, 0.98],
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
 * Lotus Pond: a flower resting on still water.
 * It stays closed while waiting and blooms fully when the work is done.
 */
export class OrbuxLotusPond extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:conic-gradient(from -70deg at 50% 66%,var(--orbux-color,#e0408a) 0 24deg,var(--orbux-color-2,#ffd0e6) 25deg 52deg,var(--orbux-color,#e0408a) 53deg 82deg,var(--orbux-color-2,#ffd0e6) 83deg 112deg,var(--orbux-color,#e0408a) 113deg 140deg,transparent 141deg);clip-path:circle(46%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-lotus-pond')) {
  customElements.define('orbux-lotus-pond', OrbuxLotusPond);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-lotus-pond': OrbuxLotusPond;
  }
}
