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
// A clear shell in front of everything: a tinted rim and one window reflection.
vec4 glass(vec4 o, vec2 p, float px) {
  float r = length(p), body = smoothstep(1.0 + px, 1.0 - px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.45 * p.y), (pow(1.0 - z, 2.6) * 0.75 + 0.04) * body);
  vec2 k = (p - vec2(-0.45, 0.53)) * rot(-0.72);
  float shine = smoothstep(0.22, 0.14, abs(k.x)) * smoothstep(0.09, 0.04, abs(k.y + k.x * k.x * 1.1));
  return lay(o, vec3(1.0), shine * 0.5 * body * (1.0 - 0.6 * DULL));
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = smoothstep(1.0 + px, 1.0 - px, r);
  vec2 q = p * rot(t * 0.12);
  float shard = floor(dot(p, vec2(0.8, 0.6)) * 2.3 + 0.5 * sin(p.y * 4.0) + 0.3);
  q += BREAK * vec2(-0.6, 0.8) * (mod(shard, 2.0) - 0.5) * 0.12;
  float ang = atan(q.y, q.x) + 0.5235988;
  float arm = floor(ang / 1.0471976);
  ang = mod(ang, 1.0471976) - 0.5235988;
  float rad = length(q);
  vec2 f = vec2(cos(ang), abs(sin(ang))) * rad;
  float grow = mix(0.62 + 0.3 * sin(t * 0.8), 0.95, max(CALM, STREAM * 0.6));
  grow = mix(grow, 0.4 + 0.92 * smoothstep(0.0, 0.8, fract(t * 0.5 + arm / 6.0)) * 0.6, TOOL);
  grow = mix(grow, 0.42, WAIT);
  // a thin film of frost ferns behind the main crystal
  float ferns = noise(vec3(f * vec2(7.0, 20.0), 3.0)) * noise(vec3(f * vec2(22.0, 9.0), 8.0));
  float film = smoothstep(grow + 0.12, grow - 0.25, rad) * (0.18 + 1.1 * ferns);
  o = lay(o, mix(uColorA, uColorB, 0.55), film * 0.62 * body);
  float w = 0.02 + px * 0.4;
  float ice = 9.0;
  ice = min(ice, seg(f, vec2(0.0), vec2(grow * 0.92, 0.0)).x - w * 1.25);
  for (int i = 0; i < 6; i++) {
    float x = 0.12 + float(i) * 0.135;
    float reach = max(0.0, grow * 0.95 - x) * (0.6 - 0.22 * mod(float(i), 2.0));
    vec2 tip = vec2(x, 0.0) + vec2(0.5, 0.866) * reach;
    ice = min(ice, seg(f, vec2(x, 0.0), tip).x - w * 0.85 * step(0.02, reach) + step(reach, 0.02));
    vec2 mid = mix(vec2(x, 0.0), tip, 0.6);
    ice = min(ice, seg(f, mid, mid + vec2(1.0, 0.0) * reach * 0.36).x - w * 0.6 + step(reach, 0.12));
  }
  float hex = max(f.x, f.x * 0.5 + f.y * 0.866) - 0.13;
  ice = min(ice, abs(hex) - w * 0.7);
  float solid = smoothstep(px, -px, ice);
  float wave = STREAM * pow(0.5 + 0.5 * sin(rad * 9.0 - t * 5.0), 4.0);
  vec3 c = mix(mix(uColorA, uColorB, 0.62 + 0.3 * f.y / max(rad, 0.05)), vec3(1.0), 0.3 + 0.5 * wave);
  o = lay(o, uColorB, exp(-max(ice, 0.0) * 26.0) * 0.4 * body * (0.4 + ENERGY));
  o = lay(o, c, solid * body);
  // glints where the ice catches the light
  float glint = step(0.93, hash(vec3(floor(q * 26.0), 1.0))) * pow(0.5 + 0.5 * sin(t * 2.5 + hash(vec3(floor(q * 26.0), 2.0)) * 40.0), 8.0);
  o = lay(o, vec3(1.0), glint * solid * 0.9 * (1.0 - DULL));
  float line = dot(p, vec2(0.8, 0.6)) * 2.3 + 0.5 * sin(p.y * 4.0) + 0.3;
  float crack = smoothstep(0.03 + px * 2.0, 0.008, min(fract(line), 1.0 - fract(line)));
  o = lay(o, mix(uColorB, vec3(1.0), 0.4), crack * BREAK * body);
  o = glass(o, p, px);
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
    a: [0.353, 0.471, 0.722],
    b: [0.761, 0.847, 0.965],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.169, 0.451, 0.902],
    b: [0.706, 0.902, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.043, 0.561, 0.816],
    b: [0.576, 0.984, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.784, 0.412, 0.102],
    b: [1, 0.878, 0.541],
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
 * Frost: ice growing across clear glass.
 * A full snowflake forms when the work is done, and the glass cracks on error.
 */
export class OrbuxFrost extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-conic-gradient(var(--orbux-color-2,#c9ecff) 0 8deg,transparent 12deg 60deg);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-frost')) {
  customElements.define('orbux-frost', OrbuxFrost);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-frost': OrbuxFrost;
  }
}
