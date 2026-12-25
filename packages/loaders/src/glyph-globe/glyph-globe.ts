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

// 3 by 5 letters, one bit per pixel.
float letter(float i) {
  if (i < 1.0) return 11245.0;
  if (i < 2.0) return 27566.0;
  if (i < 3.0) return 14627.0;
  if (i < 4.0) return 27502.0;
  if (i < 5.0) return 31143.0;
  if (i < 6.0) return 31140.0;
  if (i < 7.0) return 23533.0;
  if (i < 8.0) return 29847.0;
  if (i < 9.0) return 23469.0;
  if (i < 10.0) return 18727.0;
  if (i < 11.0) return 27501.0;
  if (i < 12.0) return 11114.0;
  if (i < 13.0) return 27565.0;
  if (i < 14.0) return 14478.0;
  if (i < 15.0) return 29842.0;
  if (i < 16.0) return 23407.0;
  if (i < 17.0) return 23213.0;
  return 29351.0;
}
vec2 glyph(vec3 n, float rows, float t, float px) {
  float gap = 3.14159265 / rows;
  float row = floor(asin(clamp(n.y, -0.9999, 0.9999)) / gap);
  float lat = (row + 0.5) * gap;
  float count = max(3.0, floor(cos(lat) * 2.9 * rows));
  float way = mod(row, 2.0) * 2.0 - 1.0;
  float spin = t * (0.12 * way * (1.0 - STREAM) + 0.9 * STREAM * (0.7 + 0.3 * hash(vec3(row, 3.0, 1.0))) + 0.6 * way * TOOL);
  spin *= (1.0 - CALM) * (1.0 - WAIT);
  float a = (atan(n.x, n.z) - spin) / 6.2831853 * count;
  float col = mod(floor(a), count);
  vec2 f = vec2(fract(a), fract(asin(clamp(n.y, -0.9999, 0.9999)) / gap));
  float h = hash(vec3(row, col, 1.0));
  float change = floor(t * (0.35 + 6.0 * BREAK) * (1.0 - CALM) + h * 9.0);
  float code = letter(floor(hash(vec3(row, col, change)) * 17.99));
  vec2 g = (f - vec2(0.14, 0.14)) / vec2(0.72, 0.72) * vec2(3.0, 5.0);
  vec2 cell = floor(g);
  float on = 0.0;
  if (cell.x >= 0.0 && cell.x < 3.0 && cell.y >= 0.0 && cell.y < 5.0) {
    float bit = (2.0 - cell.x) + 3.0 * cell.y;
    on = mod(floor(code / pow(2.0, bit) + 0.001), 2.0);
  }
  // spaces between words
  on *= step(0.17, hash(vec3(row, floor(col + 0.5), 7.0)));
  float bright = 0.4 + 0.6 * smoothstep(0.35, 0.75, noise(vec3(n * 1.8 + t * 0.35)));
  bright = mix(bright, 0.35 + 0.65 * step(0.75, hash(vec3(row, floor(t * 1.8), 4.0))), TOOL);
  bright = mix(bright, 0.95, CALM);
  bright = mix(bright, 0.24 + 0.7 * step(0.86, h) * (0.5 + 0.5 * sin(t * 4.0)), WAIT);
  return vec2(on, bright);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  if (r < 1.0) {
    float rows = floor(mix(8.0, 15.0, smoothstep(70.0, 420.0, uRes.y)));
    float z = sqrt(1.0 - r * r);
    vec3 b = vec3(p.x, p.y, -z), f = vec3(p.x, p.y, z);
    b.yz *= rot(0.3); f.yz *= rot(0.3);
    float sway = t * 0.16 * (1.0 - CALM);
    b.xz *= rot(sway); f.xz *= rot(sway);
    float fade = smoothstep(0.0, 0.35, z);
    vec2 far = glyph(b, rows, t, px), near = glyph(f, rows, t, px);
    o = lay(o, uColorA, far.x * 0.2 * fade);
    vec3 c = mix(uColorA, uColorB, smoothstep(0.35, 0.9, near.y) * (1.0 - 0.45 * CALM));
    c = mix(c, vec3(1.0), smoothstep(0.85, 1.0, near.y) * 0.25 * (1.0 - DULL));
    o = lay(o, c, near.x * mix(0.45, 1.0, fade) * (0.4 + 0.6 * near.y));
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
    a: [0.322, 0.369, 0.651],
    b: [0.639, 0.698, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.29, 0.271, 0.941],
    b: [0.455, 0.863, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.031, 0.475, 0.847],
    b: [0.208, 0.902, 0.8],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.812, 0.298, 0.047],
    b: [1, 0.741, 0.235],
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
 * Glyph Globe: a clear globe made only of letters.
 * They stream around it as text arrives and settle into neat lines when done.
 */
export class OrbuxGlyphGlobe extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-linear-gradient(var(--orbux-color,#4a45f0) 0 6%,transparent 7% 13%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-glyph-globe')) {
  customElements.define('orbux-glyph-globe', OrbuxGlyphGlobe);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-glyph-globe': OrbuxGlyphGlobe;
  }
}
