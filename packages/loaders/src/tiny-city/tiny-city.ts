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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float turn = t * 0.16, R = 0.52;
  o = lay(o, uColorB, exp(-max(r - R, 0.0) * 6.5) * (0.22 + 0.3 * DONE) * smoothstep(1.0, 0.8, r) * (1.0 - DULL));
  float a = atan(p.y, p.x);
  // two rows of buildings: a tall dim one behind and a lit one in front
  for (int i = 0; i < 2; i++) {
    float row = float(i), n = 21.0 - 4.0 * (1.0 - row) + 3.0 * row;
    float g = (a + turn * (0.75 + 0.25 * row)) / 6.2831853 * n + row * 0.4;
    float id = mod(floor(g), n), f = fract(g) - 0.5;
    float h = hash(vec3(id, row, 1.0)), h2 = hash(vec3(id, row, 5.0)), kind = hash(vec3(id, row, 8.0));
    float unit = 6.2831853 / n * R;
    float x = f * unit * (r / R) + 0.0, high = r - R;
    float tall = (0.13 + 0.25 * h * h) * (1.0 + 0.12 * (1.0 - row));
    tall *= 1.0 - 0.35 * BREAK * step(0.6, h2);
    float w = unit * (0.33 + 0.12 * h2);
    x += BREAK * high * 0.5 * (h2 - 0.5);
    float d = max(abs(x) - w, high - tall);
    // some have a pitched roof, some a mast
    if (kind > 0.66) d = max(abs(x) - w, high - tall - (w - abs(x)) * 0.9);
    float mast = kind < 0.25 ? max(abs(x) - 0.006, high - tall - 0.075) : 9.0;
    float solid = fill(min(d, mast)) * step(-0.03, high);
    float side = 0.55 + 0.45 * smoothstep(w, -w, x);
    vec3 c = mix(uColorA * 0.45, mix(uColorA, uColorB, 0.28 + 0.2 * h2), row) * side;
    o = lay(o, c, solid);
    vec2 cell = vec2(x / 0.033, high / 0.042);
    vec2 cid = floor(cell), cf = abs(fract(cell) - 0.5);
    float pane = fill((max(cf.x - 0.27, cf.y - 0.29)) * 0.035) * step(abs(x), w - 0.012) * step(0.02, high) * step(high, tall - 0.018);
    float wh = hash(vec3(cid + id * 3.0, row + 2.0));
    float on = step(0.52, fract(wh + 0.12 * floor(t * 0.6 + wh * 5.0)));
    on = mix(on, 0.15 + step(abs(mod(floor(t * 1.5) * 5.0, n) - id), 0.5), TOOL);
    on = mix(on, step(0.35, fract(wh * 3.0 + cid.y * 0.21 - t * 0.9)), STREAM);
    on = mix(on, step(0.84, wh), WAIT);
    on = mix(on, 1.0, DONE);
    on = mix(on, step(0.8, hash(vec3(floor(t * 9.0), id, 1.0))) * step(0.5, wh), BREAK) * (1.0 - 0.9 * DULL);
    o = lay(o, mix(uColorA * 0.3, mix(uColorB, vec3(1.0), 0.35), clamp(on, 0.0, 1.0)), pane * (0.55 + 0.45 * row));
    float beacon = kind < 0.25 ? length(vec2(x, high - tall - 0.08)) : 9.0;
    o = lay(o, mix(uColorB, vec3(1.0), 0.4), (fill(beacon - 0.011) + exp(-beacon * 30.0) * 0.8) * step(0.5, fract(t * 0.8 + h)) * (1.0 - DULL) * row);
  }
  // the ball: ground, and roads with traffic
  if (r < R + px) {
    vec2 g = p / R;
    float z = sqrt(max(0.0, 1.0 - dot(g, g)));
    vec3 n = vec3(g, z);
    n.xy *= rot(turn);
    float light = 0.35 + 0.65 * clamp(dot(vec3(g, z), normalize(vec3(-0.5, 0.65, 0.5))), 0.0, 1.0);
    vec3 c = mix(uColorA * 0.55, mix(uColorA, uColorB, 0.42), light * (0.75 + 0.35 * noise(n * 5.0)));
    float road = 9.0, s = 0.0;
    for (int i = 0; i < 3; i++) {
      float k = float(i);
      vec3 m = n;
      m.xy *= rot(k * 1.0471976 + 0.3);
      m.yz *= rot(0.55);
      if (abs(m.y) < road) { road = abs(m.y); s = atan(m.x, m.z) * 3.0 + k; }
    }
    c = mix(c, uColorA * 0.2, smoothstep(0.075, 0.05, road));
    float go = fract(s * 1.4 - t * 0.6);
    float cars = smoothstep(0.1, 0.0, abs(go - 0.5)) * smoothstep(0.035, 0.01, road);
    c = mix(c, mix(uColorB, vec3(1.0), 0.5), cars * (0.45 + 0.55 * max(STREAM, ENERGY)) * (1.0 - WAIT * 0.7) * (1.0 - DULL) * (1.0 - BREAK));
    c += uColorB * pow(1.0 - z, 3.0) * 0.35;
    o = lay(o, c, fill(r - R));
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
    a: [0.298, 0.341, 0.525],
    b: [0.816, 0.831, 0.902],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.235, 0.259, 0.706],
    b: [1, 0.839, 0.549],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.408, 0.675],
    b: [0.549, 0.965, 0.894],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.557, 0.235, 0.204],
    b: [1, 0.831, 0.369],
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
 * Tiny City: a small city wrapped round a ball.
 * A different building lights for each tool call, and all of them when done.
 */
export class OrbuxTinyCity extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color,#3a3fa8) 0 34%,transparent 35%),repeating-conic-gradient(var(--orbux-color,#3a3fa8) 0 9deg,transparent 10deg 14deg,var(--orbux-color-2,#ffd98a) 15deg 21deg,transparent 22deg 26deg);mask:radial-gradient(circle,#000 62%,transparent 64%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-tiny-city')) {
  customElements.define('orbux-tiny-city', OrbuxTinyCity);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-tiny-city': OrbuxTinyCity;
  }
}
