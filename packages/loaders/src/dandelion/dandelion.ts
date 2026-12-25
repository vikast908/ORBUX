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
  float sway = 0.05 * sin(t * 1.1) + 0.02 * sin(t * 2.7) + 0.05 * STREAM + BREAK * 0.05 * sin(t * 17.0);
  vec2 c = vec2(sway, 0.2);
  // stem bends with the head
  float u = clamp((p.y + 0.93) / (c.y + 0.93), 0.0, 1.0);
  float x = sway * u * u + 0.05 * sin(u * 2.6);
  x -= 0.05 * sin(2.6) * u;
  float stem = max(abs(p.x - x) - 0.017, max(p.y - c.y, -0.93 - p.y));
  o = lay(o, mix(uColorA * 0.5, mix(uColorA, uColorB, 0.4), smoothstep(0.015, -0.015, p.x - x)), fill(stem));
  for (int i = 0; i < 2; i++) {
    float s = float(i) * 2.0 - 1.0;
    vec2 q = (p - vec2(0.0, -0.9)) * rot(-s * 0.95);
    float v = clamp(q.y / 0.42, 0.0, 1.0);
    float leaf = max(abs(q.x + 0.05 * s * v * v) - 0.055 * sin(v * 3.0) * (0.72 + 0.28 * cos(q.y * 48.0)), max(-q.y, q.y - 0.42));
    o = lay(o, mix(uColorA * 0.5, mix(uColorA, uColorB, 0.3), v), fill(leaf));
  }
  vec2 h = p - c;
  float d0 = length(h);
  o = lay(o, uColorB, exp(-d0 * 3.3) * (0.18 + 0.12 * ENERGY + 0.35 * DONE) * (1.0 - 0.7 * DULL) * smoothstep(1.0, 0.75, r));
  // seeds sit evenly on a sphere; the far ones are drawn first
  for (int i = 0; i < 84; i++) {
    float k = float(i), z = -1.0 + (k + 0.5) / 42.0;
    float a = k * 2.3999632, w = sqrt(1.0 - z * z);
    vec2 dir = vec2(cos(a), sin(a)) * w;
    float j = hash(vec3(k, 1.0, 1.0)), j2 = hash(vec3(k, 2.0, 1.0));
    float loose = STREAM * step(0.6, j) + TOOL * step(0.86, j) + BREAK * step(0.45, j);
    loose = max(min(loose, 1.0), DULL * step(0.22, j));
    float go = loose * fract(t * (0.16 + 0.14 * j2) + j * 7.0);
    // when cancelled the seeds are already on their way
    go = mix(go, 0.3 + 0.55 * j2, DULL * step(0.22, j));
    vec2 from = c + dir * 0.07, to = c + dir * 0.52;
    vec2 off = go * vec2(0.85 + 0.3 * j2, 0.32 * (j2 - 0.25)) + go * 0.09 * vec2(sin(t * 2.0 + k), cos(t * 1.6 + k));
    float ang = go * 1.2 * (j2 - 0.5);
    from += off; to = from + (dir * 0.45) * mix(1.0, 0.62, step(0.001, go)) * rot(ang);
    if (abs(p.x - to.x) > 0.52 || abs(p.y - to.y) > 0.52) continue;
    float near = 0.45 + 0.55 * (0.5 + 0.5 * z), gone = 1.0 - smoothstep(0.55, 1.0, go);
    vec2 s = seg(p, from, to);
    vec3 thread = mix(uColorA, uColorB, 0.12 + 0.62 * near);
    o = lay(o, thread, fill(s.x - 0.0035) * near * 0.62 * gone);
    o = lay(o, uColorA * 0.6, fill(seg(p, from, mix(from, to, 0.13)).x - 0.009) * near * gone * step(0.001, go));
    // the parachute: fine hairs in a flat star
    vec2 v = p - to;
    float rr = length(v), size = 0.105 * (0.8 + 0.25 * j2);
    float hairs = abs(sin(atan(v.y, v.x) * 5.0 + k)) * rr;
    float tuft = smoothstep(0.009 + px * 0.5, 0.0, hairs) * smoothstep(size, size * 0.55, rr);
    float lit = DONE * (0.5 + 0.5 * sin(t * 2.4 - z * 3.0)) + STREAM * step(0.001, go) * 0.8;
    vec3 tc = mix(thread, vec3(1.0), 0.4 * lit * (1.0 - DULL));
    o = lay(o, tc, (tuft * 0.85 + smoothstep(size, 0.0, rr) * 0.13 + fill(rr - 0.009) * 0.9) * near * gone);
  }
  o = ball(o, h, 0.078, uColorA * 0.4, mix(uColorA, uColorB, 0.5));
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
    a: [0.392, 0.471, 0.643],
    b: [0.859, 0.902, 0.973],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.416, 0.345, 0.816],
    b: [0.894, 0.863, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.09, 0.518, 0.706],
    b: [0.761, 0.973, 0.949],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.722, 0.384, 0.102],
    b: [1, 0.918, 0.706],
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
 * Dandelion: a seed head swaying in the breeze.
 * It lets seeds go as text arrives, and they blow away when cancelled.
 */
export class OrbuxDandelion extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-conic-gradient(from 0deg at 50% 38%,var(--orbux-color-2,#eaf2ff) 0 1.5deg,transparent 2deg 9deg);mask:radial-gradient(circle at 50% 38%,#000 34%,transparent 36%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-dandelion')) {
  customElements.define('orbux-dandelion', OrbuxDandelion);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-dandelion': OrbuxDandelion;
  }
}
