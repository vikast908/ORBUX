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
// xy: which way the drop bends the view. z: how much drop. w: the trail it wiped.
vec4 rain(vec2 p, float scale, float t, float amount) {
  vec2 g = p * vec2(scale, scale * 0.42);
  float col = floor(g.x);
  float h = hash(vec3(col, scale, 1.0));
  g.y += t * (0.32 + 0.3 * h) + h * 7.0;
  vec2 id = floor(g), f = fract(g) - 0.5;
  float n = hash(vec3(id, scale)), here = step(1.0 - amount, n);
  float late = fract(n * 13.0 + t * 0.12);
  // slides in little runs: slow, then sudden
  float y = -0.36 * sin(late * 6.2831853 + 0.5 * sin(late * 12.0));
  float x = (hash(vec3(id, scale + 3.0)) - 0.5) * 0.5 + 0.07 * sin(g.y * 9.0 + n * 6.0);
  vec2 d = (f - vec2(x, y)) / vec2(1.0, 0.42);
  d.y += d.x * d.x * 0.6;
  float drop = smoothstep(0.23, 0.15, length(d)) * here;
  float wake = smoothstep(0.12, 0.05, abs(f.x - x)) * smoothstep(y, y + 0.08, f.y) * smoothstep(0.5, y, f.y) * here;
  vec2 b = vec2(f.x - x, (fract((f.y + 0.5) * 7.0) - 0.5) * 0.34);
  float bead = smoothstep(0.075, 0.04, length(b)) * wake * step(0.4, hash(vec3(id, floor((f.y + 0.5) * 7.0))));
  return vec4(mix(b * 7.0, d * 4.5, step(0.01, drop)), max(drop, bead), wake);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = smoothstep(1.0 + px, 1.0 - px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec2 q = p * (1.0 - 0.18 * z);
  q *= rot(-0.55 * BREAK);
  float amount = clamp(0.28 + 0.5 * ENERGY + 0.35 * BREAK, 0.0, 1.0) * (1.0 - CALM) * (1.0 - 0.7 * WAIT);
  float fall = t * (1.3 + STREAM * 1.6 + BREAK * 2.0) * (1.0 - WAIT * 0.95);
  vec4 a = rain(q + 3.0, 4.2, fall, amount), b = rain(q + 9.7, 6.8, fall * 1.2, amount);
  // still beads that never run
  vec2 sg = q * rot(0.6) * 11.0 + 0.35 * sin(q.yx * 9.0), sid = floor(sg), sf = fract(sg) - 0.5;
  float sh = hash(vec3(sid, 4.0));
  sf -= (vec2(sh, fract(sh * 17.0)) - 0.5) * 0.5;
  float still = smoothstep(0.2 * sh + 0.05, 0.2 * sh - 0.03, length(sf)) * step(0.5, sh) * (1.0 - CALM);
  float wet = max(max(a.z, b.z), still);
  vec2 bend = a.z > 0.1 ? a.xy : b.z > 0.1 ? b.xy : sf * 5.0;
  float wiped = max(a.w, b.w);
  float mist = (0.52 + 0.3 * noise(vec3(q * 2.4, t * 0.1)) + 0.12 * p.y) * (1.0 - 0.72 * wiped) * (1.0 - 0.82 * CALM);
  float lane = TOOL * step(abs(mod(floor(t * 2.0), 5.0) - floor((q.x + 1.0) * 2.5)), 0.5);
  o = lay(o, mix(uColorA, uColorB, 0.42 + 0.35 * p.y + 0.35 * lane), mist * body * 0.92);
  // a drop shows the scene upside down: dark on top, light below
  vec3 c = mix(uColorB, uColorA * 0.5, smoothstep(-0.8, 0.9, bend.y));
  c = mix(c, vec3(1.0), smoothstep(0.45, 0.1, length(bend - vec2(-0.35, 0.45))) * 0.9 * (1.0 - 0.6 * DULL));
  c = mix(c, uColorB, 0.4 * smoothstep(0.0, -1.0, bend.y));
  o = lay(o, c, wet * body * 0.95);
  o.a *= body;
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
    a: [0.337, 0.443, 0.612],
    b: [0.773, 0.839, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.184, 0.388, 0.784],
    b: [0.749, 0.902, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.043, 0.518, 0.722],
    b: [0.627, 0.973, 0.933],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.722, 0.38, 0.102],
    b: [1, 0.878, 0.627],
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
 * Rain Glass: drops running down a misted pane.
 * The rain follows the text, and the glass clears when the work is done.
 */
export class OrbuxRainGlass extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(ellipse at 50% 60%,var(--orbux-color-2,#c9ecff) 0 22%,transparent 26%) 0 0/18% 24%,var(--orbux-color,#3a78c8);border-radius:50%;opacity:.8;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-rain-glass')) {
  customElements.define('orbux-rain-glass', OrbuxRainGlass);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-rain-glass': OrbuxRainGlass;
  }
}
