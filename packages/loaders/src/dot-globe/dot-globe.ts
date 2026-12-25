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

// Returns coverage of the nearest dot, and how excited it is.
vec2 dots(vec3 n, float rows, float t, float px) {
  float gap = 3.14159265 / rows;
  float row = floor(asin(clamp(n.y, -0.9999, 0.9999)) / gap);
  float lat = (row + 0.5) * gap;
  float count = max(1.0, floor(cos(lat) * 2.0 * rows + 0.5));
  // tool calls: rows gear against each other. error: rows slip out of line
  float spin = uMove.z * t * (mod(row, 2.0) * 2.0 - 1.0) * 0.55;
  spin += uPose.y * (hash(vec3(row, floor(t * 4.0), 1.0)) - 0.5) * 0.7;
  float cell = 6.2831853 / count;
  float lon = (floor((atan(n.z, n.x) + spin) / cell) + 0.5) * cell;
  float at = lon - spin;
  vec3 q = vec3(cos(lat) * cos(at), sin(lat), cos(lat) * sin(at));

  float wave = smoothstep(0.32, 0.74, noise(q * 1.7 + vec3(t * 0.5, -t * 0.35, t * 0.2)));
  wave = mix(wave, 0.5 + 0.5 * sin(at * 2.0 + q.y * 3.0 - t * 3.6), uMove.y);
  float key = mod(row * 3.0 + floor(lon / cell), 5.0);
  wave = mix(wave, step(key, 1.5) * 0.95 + 0.08, uMove.z);
  wave = mix(wave, pow(0.5 + 0.5 * sin(acos(clamp(q.y, -1.0, 1.0)) * 5.0 - t * 2.2), 3.0) * 0.6, uMove.w);
  wave = mix(wave, 0.72, uPose.x);
  wave = mix(wave, step(0.5, hash(vec3(row, lon, floor(t * 3.0)))), uPose.y * 0.75);
  float size = gap * (0.12 + 0.36 * wave * (0.7 + 0.35 * uMove.x));
  return vec2(1.0 - smoothstep(size - px, size + px, distance(n, q)), wave);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec3 outCol = uColorB;
  float alpha = 0.0;
  if (r < 1.0) {
    float rows = floor(mix(11.0, 26.0, smoothstep(50.0, 420.0, uRes.y)));
    float z = sqrt(1.0 - r * r);
    vec3 hot = mix(uColorB, vec3(1.0), 0.4);
    float soft = px / max(z, 0.22);
    vec3 f = vec3(p, z), b = vec3(p, -z);
    f.xy *= rot(0.36); b.xy *= rot(0.36);
    f.xz *= rot(t * 0.32); b.xz *= rot(t * 0.32);
    vec2 far = dots(b, rows, t, soft);
    vec2 near = dots(f, rows, t, soft);
    float fade = smoothstep(0.0, 0.3, z);
    outCol = mix(uColorA, uColorB, far.y * 0.5);
    alpha = far.x * 0.3 * fade;
    vec3 c = mix(uColorA, uColorB, smoothstep(0.1, 0.7, near.y));
    c = mix(c, hot, smoothstep(0.65, 1.0, near.y) * 0.8);
    float cover = near.x * mix(0.55, 1.0, fade) * (1.0 - 0.35 * uPose.w);
    outCol = mix(outCol, c, cover / max(cover + alpha * (1.0 - cover), 1e-3));
    alpha = cover + alpha * (1.0 - cover);
  }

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
    a: [0.298, 0.345, 0.659],
    b: [0.596, 0.651, 0.91],
    move: [0.1, 0, 0, 0],
    pose: [0.5, 0, 0.5, 0],
  },
  thinking: {
    a: [0.294, 0.325, 0.941],
    b: [0.498, 0.878, 1],
    move: [0.6, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.498, 0.816],
    b: [0.325, 0.949, 0.847],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.851, 0.329, 0.059],
    b: [1, 0.761, 0.302],
    move: [0.5, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.353, 0.451, 0.639],
    b: [0.725, 0.804, 0.933],
    move: [0.2, 0, 0, 1],
    pose: [0, 0, 0.6, 0],
  },
  done: {
    a: [0.071, 0.592, 0.353],
    b: [0.478, 0.933, 0.612],
    move: [0.3, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.769, 0.102, 0.165],
    b: [1, 0.498, 0.361],
    move: [0.8, 0, 0, 0],
    pose: [0, 1, 0, 0],
  },
  cancelled: {
    a: [0.427, 0.435, 0.471],
    b: [0.651, 0.659, 0.69],
    move: [0.05, 0, 0, 0],
    pose: [0.85, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Dot Globe: a sphere made only of points, clear between them. State travels
 * across the surface as waves of dot size, near side and far side both visible.
 */
export class OrbuxDotGlobe extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color-2,#8fd6ff) 0 34%,transparent 38%) 50% 50%/12% 12%;border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-dot-globe')) {
  customElements.define('orbux-dot-globe', OrbuxDotGlobe);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-dot-globe': OrbuxDotGlobe;
  }
}
