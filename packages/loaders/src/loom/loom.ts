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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = smoothstep(1.0 + px, 1.0 - px, r);
  if (r < 1.0 + px) {
    float z = sqrt(max(0.0, 1.0 - r * r));
    vec3 n = vec3(p, z);
    n.xy *= rot(0.5);
    n.xz *= rot(0.35 * sin(t * 0.35));
    vec2 g = vec2(atan(n.x, max(n.z, 0.02)), asin(clamp(n.y, -1.0, 1.0)));
    float count = mix(4.6, 7.4, smoothstep(60.0, 300.0, uRes.y));
    g *= count;
    float fray = BREAK * 0.9;
    g += fray * (vec2(noise(vec3(g.yx * 0.9, 1.0 + t * 0.2)), noise(vec3(g * 0.9, 6.0 + t * 0.2))) - 0.5);
    vec2 id = floor(g), f = fract(g) - 0.5;
    float soft = px * count / max(z, 0.25);
    // which thread is on top; the pattern itself changes while it thinks
    float twill = mod(id.x + id.y, 2.0);
    float other = step(1.5, mod(id.x + id.y * 2.0 + floor(t * 0.5), 4.0));
    float over = mix(twill, other, clamp(ENERGY * 1.5, 0.0, 1.0) * (1.0 - CALM));
    float w = 0.42 - 0.1 * WAIT;
    float warp = smoothstep(w + soft, w - soft, abs(f.x));
    float weft = smoothstep(w + soft, w - soft, abs(f.y));
    // cross threads arrive row by row behind a moving front
    float front = mix(9.0, -count * 1.6 + mod(t * 5.5, count * 3.4), STREAM);
    weft *= mix(1.0, step(-id.y, front), STREAM) * (1.0 - WAIT);
    weft *= 1.0 - BREAK * step(0.55, hash(vec3(id.y, floor(id.x * 0.5), 2.0)));
    warp *= 1.0 - BREAK * step(0.72, hash(vec3(id.x, floor(id.y * 0.5), 5.0)));
    float roundX = sqrt(max(0.0, 1.0 - pow(f.x / 0.5, 2.0))), roundY = sqrt(max(0.0, 1.0 - pow(f.y / 0.5, 2.0)));
    float light = 0.4 + 0.6 * clamp(dot(vec3(p, z), normalize(vec3(-0.5, 0.65, 0.6))), 0.0, 1.0);
    float twistX = 0.85 + 0.15 * sin((f.y + f.x) * 25.0), twistY = 0.85 + 0.15 * sin((f.x + f.y) * 25.0);
    vec3 cx = mix(uColorA, uColorB, 0.12 + 0.2 * hash(vec3(id.x, 1.0, 1.0))) * (0.35 + 0.75 * roundX) * twistX;
    vec3 cy = mix(uColorA, uColorB, 0.7 + 0.3 * hash(vec3(1.0, id.y, 4.0))) * (0.4 + 0.65 * roundY) * twistY;
    // tool calls: one bright thread shoots across
    float row = floor(mod(t * 1.6, 9.0)) - 4.0;
    float shot = TOOL * step(abs(id.y - row), 0.5) * smoothstep(0.0, 0.2, fract(t * 1.6) * 3.2 - (g.x / count + 1.6));
    cy = mix(cy, mix(uColorB, vec3(1.0), 0.5), shot);
    over = mix(over, 0.0, shot);
    float dip = 0.62 + 0.38 * smoothstep(0.5, 0.2, abs(over > 0.5 ? f.y : f.x));
    vec4 top = over > 0.5 ? vec4(cx * dip, warp) : vec4(cy * dip, weft);
    vec4 low = over > 0.5 ? vec4(cy * 0.5, weft) : vec4(cx * 0.5, warp);
    o = lay(o, uColorA * 0.16, 0.8 * (1.0 - WAIT * 0.75) * (1.0 - BREAK * 0.6) * body);
    o = lay(o, low.rgb * (0.4 + light), low.a * body);
    o = lay(o, top.rgb * (0.4 + light * 0.9), top.a * body);
    o = lay(o, uColorB, pow(1.0 - z, 3.0) * 0.4 * o.a);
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
    a: [0.357, 0.373, 0.612],
    b: [0.749, 0.753, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.353, 0.239, 0.941],
    b: [1, 0.604, 0.761],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.043, 0.455, 0.8],
    b: [0.478, 0.941, 0.863],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.263, 0.059],
    b: [1, 0.812, 0.388],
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
 * Loom: colored threads that weave a ball of cloth as text arrives.
 * The threads stand bare while waiting and fray on error.
 */
export class OrbuxLoom extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-linear-gradient(90deg,var(--orbux-color,#5a3df0) 0 5%,transparent 5% 10%),repeating-linear-gradient(var(--orbux-color-2,#ff9ac2) 0 10%,var(--orbux-color,#5a3df0) 10% 20%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-loom')) {
  customElements.define('orbux-loom', OrbuxLoom);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-loom': OrbuxLoom;
  }
}
