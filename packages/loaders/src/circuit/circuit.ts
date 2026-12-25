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
    n.yz *= rot(0.16);
    float lon = atan(n.x, n.z) + t * 0.22 * (1.0 - 0.8 * WAIT), lat = asin(clamp(n.y, -1.0, 1.0));
    vec2 g = vec2(lon / 6.2831853 * 18.0, lat / 3.14159265 * 9.0 + 0.5);
    vec2 id = vec2(mod(floor(g.x), 18.0), floor(g.y)), f = fract(g) - 0.5;
    float stretch = max(cos(lat), 0.25);
    float h = hash(vec3(id, 1.0)), h2 = hash(vec3(id, 6.0));
    float soft = px * 3.2 / max(z, 0.3);
    // each tile joins its edges with straight runs and 45 degree corners
    vec2 e = h > 0.5 ? f : vec2(-f.x, f.y);
    float d = min(seg(e, vec2(-0.5, 0.0), vec2(0.0, 0.5)).x, seg(e, vec2(0.0, -0.5), vec2(0.5, 0.0)).x);
    if (h2 > 0.62) d = min(abs(f.x), abs(f.y));
    float trace = smoothstep(0.055 + soft, 0.055 - soft * 0.5, d);
    float pad = smoothstep(0.17 + soft, 0.17 - soft, length(f)) * step(0.62, h2);
    float eye = smoothstep(0.075 + soft, 0.075 - soft, length(f)) * step(0.62, h2);
    float isChip = step(0.84, h2);
    vec2 b = abs(f * vec2(stretch, 1.0)) - vec2(0.27 * stretch + 0.05, 0.3);
    float chip = smoothstep(soft, -soft, max(b.x, b.y)) * isChip;
    float pins = isChip * smoothstep(0.42, 0.4, abs(f.y)) * smoothstep(soft, -soft, abs(fract(f.x * 7.0) - 0.5) - 0.2) * step(abs(f.x), 0.28);
    // current: bright fronts that travel over the surface
    vec3 s = vec3(cos(lat) * sin(lon), n.y, cos(lat) * cos(lon));
    float front = pow(0.5 + 0.5 * sin((s.x + s.y * 1.3) * 5.0 + h * 1.5 - t * 3.2), 5.0) * (0.35 + ENERGY);
    front = mix(front, pow(0.5 + 0.5 * sin(lon * 4.0 - t * 5.5 + h), 3.0), STREAM);
    front = mix(front, 0.8, CALM) * (1.0 - 0.85 * WAIT);
    front = mix(front, step(0.55, hash(vec3(id, floor(t * 9.0)))), BREAK);
    float light = 0.35 + 0.65 * clamp(dot(vec3(p, z), normalize(vec3(-0.5, 0.7, 0.55))), 0.0, 1.0);
    vec3 c = uColorA * mix(0.12, 0.5, light);
    c = mix(c, mix(uColorA, uColorB, 0.25 + front * 0.75), trace * (0.45 + 0.55 * front));
    c = mix(c, uColorB, pad * (0.5 + 0.5 * front));
    c = mix(c, uColorA * 0.15, eye);
    float on = TOOL * step(0.5, hash(vec3(id, floor(t * 1.4)))) + ENERGY * 0.35 * front + CALM * 0.8;
    c = mix(c, uColorB * 0.8, pins);
    c = mix(c, mix(mix(uColorA, uColorB, 0.22), mix(uColorB, vec3(1.0), 0.4), clamp(on, 0.0, 1.0)), chip);
    c += pow(1.0 - z, 2.6) * uColorB * 0.6;
    c += vec3(1.0) * pow(max(dot(reflect(vec3(0.0, 0.0, -1.0), vec3(p, z)), normalize(vec3(-0.5, 0.7, 0.5))), 0.0), 40.0) * 0.35;
    o = lay(o, c, body);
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
    a: [0.247, 0.333, 0.565],
    b: [0.624, 0.741, 0.941],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.11, 0.306, 0.816],
    b: [0.361, 0.949, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.024, 0.478, 0.604],
    b: [0.42, 1, 0.824],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.627, 0.235, 0.047],
    b: [1, 0.808, 0.29],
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
 * Circuit: a dark ball etched with traces that carry current.
 * A different chip lights up for each tool call.
 */
export class OrbuxCircuit extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-linear-gradient(90deg,var(--orbux-color-2,#5cf2ff) 0 2%,transparent 3% 16%),repeating-linear-gradient(var(--orbux-color-2,#5cf2ff) 0 2%,var(--orbux-color,#0f3d8c) 3% 16%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-circuit')) {
  customElements.define('orbux-circuit', OrbuxCircuit);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-circuit': OrbuxCircuit;
  }
}
