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

float box(vec2 p, vec2 b, float corner) {
  vec2 d = abs(p) - b + corner;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner;
}

// Polished metal: x runs from -1 to 1 across a rounded surface.
vec3 metal(float x) {
  float s = 0.5 + 0.5 * cos((x + 0.38) * 3.3);
  vec3 c = mix(uColorA * 0.38, mix(uColorA, uColorB, 0.85), s * s);
  return mix(c, vec3(1.0), smoothstep(0.9, 1.0, s) * 0.45 * (1.0 - DULL));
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
  float beat = t * 5.0, key = floor(beat), hit = fract(beat);
  float strike = exp(-hit * 5.0) * (1.0 - WAIT) * (1.0 - DONE) * (1.0 - DULL);
  float col = mod(key, 14.0), row = floor(key / 14.0);
  // the page slides left as it fills, then jumps back one line up
  float shift = mix(0.13 - 0.26 * (col + smoothstep(0.0, 0.3, hit)) / 14.0, 0.0, max(DONE, WAIT));
  float climb = smoothstep(0.0, 0.8, (col + hit) * 0.5) * 0.088;
  vec2 s = p - vec2(shift, 0.0);
  float page = box(s - vec2(0.0, 0.47), vec2(0.4, 0.38), 0.02);
  o = lay(o, mix(uColorB, vec3(1.0), 0.72 - 0.4 * DULL) * (0.86 + 0.14 * smoothstep(0.1, 0.5, s.y)), fill(page));
  float ly = (s.y - 0.27 - climb) / 0.088, line0 = floor(ly);
  float cx = (s.x + 0.31) / 0.0443, ch = floor(cx);
  float h = hash(vec3(ch, line0 - row, 2.0));
  float word = step(0.2, h) * step(0.0, ch) * step(ch, 13.0) * step(0.0, line0 + 1.0);
  float typed = line0 < -0.5 ? step(ch, col - 1.0) : 1.0;
  typed = max(typed, DONE);
  vec2 cell = vec2(fract(cx) - 0.5, fract(ly) - 0.5) * vec2(0.0443, 0.088);
  float glyph = box(cell, vec2(0.0165, 0.013 + 0.012 * hash(vec3(ch, line0 - row, 5.0))), 0.004);
  o = lay(o, mix(uColorA * 0.6, uColorA, 0.5), fill(max(glyph, page + 0.03)) * word * typed * step(0.2, p.y));
  // the roller and its knobs
  float ax = abs(p.x - shift);
  o = lay(o, metal((p.y - 0.13) / 0.05), fill(box(vec2(ax - 0.67, p.y - 0.13), vec2(0.05, 0.045), 0.015)));
  o = lay(o, mix(uColorA * 0.22, uColorB * 0.6, smoothstep(0.07, 0.0, abs(p.y - 0.165))), fill(box(vec2(ax, p.y - 0.13), vec2(0.61, 0.075), 0.03)));
  // body
  float wide = 0.6 + 0.12 * smoothstep(0.0, -0.6, p.y);
  float body = max(box(p + vec2(0.0, 0.36), vec2(0.74, 0.4), 0.13), abs(p.x) - wide);
  vec3 paint = mix(uColorA * 0.62, mix(uColorA, uColorB, 0.42), smoothstep(-0.8, 0.1, p.y));
  paint = mix(paint, vec3(1.0), smoothstep(0.02, 0.0, abs(body + 0.035)) * step(-0.1, p.y) * 0.45 * (1.0 - DULL));
  o = lay(o, paint, fill(body));
  // the fan of type bars in its opening
  vec2 f = p - vec2(0.0, -0.29);
  float well = max(length(f * vec2(0.78, 1.0)) - 0.31, -f.y);
  o = lay(o, uColorA * 0.16, fill(well));
  vec2 goal = vec2(0.0, 0.1);
  float live = floor(hash(vec3(key, 1.0, 1.0)) * 11.0);
  for (int i = 0; i < 11; i++) {
    float k = float(i), a = 0.35 + k * 0.2441;
    vec2 root = vec2(0.0, -0.29) + vec2(cos(a) * 0.36, sin(a) * 0.27);
    vec2 rest = vec2(0.0, -0.27) + vec2(cos(a) * 0.1, sin(a) * 0.05);
    float up = step(abs(k - live), 0.5) * strike;
    up = mix(up, step(2.5, k) * step(k, 7.5) * (0.62 + 0.07 * mod(k, 3.0) + 0.02 * sin(t * 30.0 + k)), BREAK);
    vec2 end = mix(rest, goal + vec2(0.0, -0.02), up);
    float bar = seg(p, root, end).x - 0.01;
    float headd = box((p - end) , vec2(0.02, 0.018), 0.004);
    vec3 c = mix(mix(uColorA, uColorB, 0.62), vec3(1.0), 0.55 * up);
    o = lay(o, c, fill(min(bar, headd)) * (up > 0.05 ? 1.0 : fill(well)));
  }
  o = lay(o, uColorB, exp(-length(p - goal) * 14.0) * strike * 0.8);
  // round keys
  for (int i = 0; i < 3; i++) {
    float r0 = float(i), y = -0.405 - 0.125 * r0, n = 9.0 - r0;
    float gx = p.x / 0.135 + 0.5 * mod(n + 1.0, 2.0), id = floor(gx + 0.5);
    if (abs(id - 0.5 * mod(n + 1.0, 2.0)) > (n - 1.0) * 0.5 + 0.1) continue;
    float kid = hash(vec3(id, r0, 3.0));
    float down = step(0.86, hash(vec3(id, r0, key))) * strike;
    float call = TOOL * step(abs(mod(floor(t * 3.0), 9.0) - (id + 4.0)), 0.5);
    vec2 c = vec2((gx - id) * 0.135, p.y - y + 0.018 * down);
    float kd = length(c) - 0.052;
    o = lay(o, uColorA * 0.2, fill(length(c + vec2(0.0, 0.018 - 0.014 * down)) - 0.055));
    o = lay(o, mix(mix(uColorB, vec3(1.0), 0.45), vec3(1.0), max(down, call)) * (0.8 + 0.2 * smoothstep(-0.05, 0.05, c.y)), fill(kd));
    o = lay(o, uColorA * 0.45, fill(kd + 0.016) * (1.0 - 0.8 * max(down, call)));
    o = lay(o, mix(uColorB, vec3(1.0), 0.4), fill(box(c, vec2(0.012 + 0.008 * kid, 0.005), 0.002)));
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
    a: [0.373, 0.416, 0.58],
    b: [0.784, 0.816, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.816, 0.227, 0.384],
    b: [1, 0.776, 0.812],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.502, 0.706],
    b: [0.635, 0.965, 0.918],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.29, 0.063],
    b: [1, 0.839, 0.478],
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
 * Typewriter: a small typewriter whose bars strike with each letter.
 * The bars jam on error, and the page is full when the work is done.
 */
export class OrbuxTypewriter extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(#fff 0 40%,transparent 40%) center top/50% 100% no-repeat,linear-gradient(transparent 42%,var(--orbux-color,#d84a6a) 43% 86%,transparent 87%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 1.0;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-typewriter')) {
  customElements.define('orbux-typewriter', OrbuxTypewriter);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-typewriter': OrbuxTypewriter;
  }
}
