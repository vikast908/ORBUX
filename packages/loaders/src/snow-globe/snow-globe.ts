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

// A clear shell in front of everything: a tinted rim and one window reflection.
vec4 glass(vec4 o, vec2 p, float px) {
  float r = length(p), body = smoothstep(1.0 + px, 1.0 - px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.45 * p.y), (pow(1.0 - z, 2.6) * 0.75 + 0.04) * body);
  vec2 k = (p - vec2(-0.45, 0.53)) * rot(-0.72);
  float shine = smoothstep(0.22, 0.14, abs(k.x)) * smoothstep(0.09, 0.04, abs(k.y + k.x * k.x * 1.1));
  return lay(o, vec3(1.0), shine * 0.5 * body * (1.0 - 0.6 * DULL));
}
vec4 pine(vec4 o, vec2 p, vec2 foot, float size, float tone, float lit, float px) {
  vec2 q = (p - foot) / size;
  float soft = px / size;
  float trunk = smoothstep(soft, -soft, abs(q.x) - 0.06) * step(0.0, q.y) * step(q.y, 0.25);
  o = lay(o, uColorA * 0.25, trunk);
  for (int i = 0; i < 3; i++) {
    float k = float(i), low = 0.16 + k * 0.27, high = low + 0.46 - k * 0.03;
    float w = (0.42 - k * 0.09) * (high - q.y) / (high - low);
    float tier = smoothstep(soft, -soft, abs(q.x) - w) * smoothstep(-soft, soft, q.y - low - 0.05 * cos(q.x * 9.0) + 0.04);
    vec3 c = mix(uColorA * 0.28, uColorA * 0.75, tone + 0.3 * smoothstep(0.3, -0.3, q.x));
    c = mix(c, vec3(1.0), smoothstep(0.75, 0.95, (abs(q.x) + 0.03) / max(w, 0.01)) * step(q.y, high) * 0.6);
    o = lay(o, c, tier * step(q.y, high));
  }
  float star = smoothstep(0.12, 0.0, length(q - vec2(0.0, 1.17)));
  return lay(o, mix(uColorB, vec3(1.0), 0.5), star * lit);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  vec2 g = (p - vec2(0.0, 0.12)) / 0.86;
  float rad = length(g);
  float gpx = px / 0.86;
  float body = smoothstep(1.0 + gpx, 1.0 - gpx, rad);
  float z = sqrt(max(0.0, 1.0 - min(rad * rad, 1.0)));
  // base
  float by = p.y + 0.78;
  float wide = 0.6 + 0.07 * smoothstep(0.02, -0.14, by) + 0.03 * step(by, -0.1);
  float base = smoothstep(px, -px, abs(p.x) - wide) * smoothstep(px, -px, abs(by + 0.015) - 0.135);
  vec3 wood = mix(uColorA * 0.35, mix(uColorA, uColorB, 0.5), smoothstep(0.6, -0.5, p.x) * 0.8);
  wood = mix(wood, uColorB, smoothstep(0.015 + px, 0.0, abs(by + 0.03)) * 0.7);
  o = lay(o, wood, base * step(p.y, -0.62));
  o = lay(o, mix(uColorA * 0.75, uColorB, smoothstep(0.9, -0.7, g.y) * 0.75), body * 0.62);
  float ground = -0.5 + 0.05 * sin(g.x * 3.0 + 1.0) + 0.03 * sin(g.x * 7.0) + 0.07 * CALM * (1.0 - DULL);
  float lit = clamp(CALM * (1.0 - DULL) + TOOL * step(0.5, fract(t * 1.4)), 0.0, 1.0);
  vec4 scene = o;
  scene = pine(scene, g, vec2(0.42, ground + 0.02), 0.46, 0.0, TOOL * step(fract(t * 1.4), 0.5), gpx);
  scene = pine(scene, g, vec2(-0.45, ground + 0.02), 0.56, 0.08, TOOL * step(fract(t * 1.4 + 0.33), 0.5), gpx);
  scene = pine(scene, g, vec2(0.02, ground - 0.03), 0.82, 0.2, lit, gpx);
  float snow = smoothstep(gpx, -gpx, g.y - ground);
  vec3 drift = mix(mix(uColorA, vec3(1.0), 0.62), vec3(1.0), smoothstep(-0.35, 0.0, g.y - ground) * 0.8 + 0.2 * smoothstep(0.7, -0.6, g.x));
  scene = lay(scene, mix(drift, uColorB, 0.12 + 0.4 * DULL), snow);
  o = mix(o, scene, body);
  // flakes in depth: near ones are larger, faster and softer
  for (int i = 0; i < 5; i++) {
    float k = float(i), scale = 4.0 + k * 2.1;
    vec2 q = g;
    float swirl = (0.35 + ENERGY + STREAM * 0.6) * (1.0 - CALM) * (1.0 - WAIT);
    q += 0.12 * swirl * vec2(sin(g.y * 4.0 + t * 1.3 + k), cos(g.x * 4.0 - t * 1.1 + k * 2.0));
    q.y += t * (0.34 + 0.12 * k * 0.4) * (0.4 + 0.6 * swirl) * (1.0 - CALM);
    q.x += t * (STREAM * 0.5 + BREAK * 1.7) * (1.0 + 0.1 * k) + 0.05 * sin(t + k * 3.0);
    vec2 id = floor(q * scale), f = fract(q * scale) - 0.5;
    float h = hash(vec3(id, k)), h2 = hash(vec3(id, k + 6.0));
    f -= (vec2(h, h2) - 0.5) * 0.6;
    f.x *= 1.0 - 0.6 * BREAK;
    float many = 0.34 + 0.3 * ENERGY + 0.3 * BREAK - 0.24 * STREAM - 0.24 * WAIT;
    float size = 0.09 + 0.1 * h2;
    float flake = smoothstep(size + 0.03 + gpx * scale * 0.4, size - 0.05, length(f)) * step(1.0 - many, h);
    o = lay(o, vec3(1.0), flake * body * (1.0 - CALM * (1.0 - DULL) * 0.92) * (0.95 - 0.1 * k) * smoothstep(-0.05, 0.05, g.y - ground + 0.12));
  }
  o = glass(o, g, gpx);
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
    a: [0.325, 0.412, 0.557],
    b: [0.784, 0.847, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.184, 0.333, 0.722],
    b: [0.706, 0.839, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.051, 0.471, 0.659],
    b: [0.651, 0.953, 0.941],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.549, 0.247, 0.227],
    b: [1, 0.843, 0.584],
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
 * Snow Globe: snow drifting over tiny pines.
 * It swirls while working, becomes a blizzard on error, and settles when done.
 */
export class OrbuxSnowGlobe extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,#fff 0 12%,transparent 16%) 0 0/16% 16%,linear-gradient(var(--orbux-color,#2f55b0) 62%,#fff 64%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-snow-globe')) {
  customElements.define('orbux-snow-globe', OrbuxSnowGlobe);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-snow-globe': OrbuxSnowGlobe;
  }
}
