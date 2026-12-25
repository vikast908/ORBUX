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

float bulb(float y) {
  float s = clamp(abs(y) / 0.8, 0.0, 1.0);
  return 0.034 + 0.47 * pow(max(sin(pow(s, 1.05) * 2.62), 0.0), 1.25);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float loop0 = fract(t * 0.16);
  float flow = uProgress >= 0.0 ? uProgress : clamp(loop0 / 0.86, 0.0, 1.0);
  float flip = uProgress >= 0.0 ? 0.0 : smoothstep(0.88, 1.0, loop0);
  flow = mix(flow, 1.0, CALM * (1.0 - DULL) * step(0.95, CALM + 0.05));
  flow = mix(flow, uProgress >= 0.0 ? uProgress : 0.45, DULL);
  vec2 q = p * rot(flip * 3.14159265 * (1.0 - CALM) + 0.1 * sin(t * 0.7) * (1.0 - CALM) + BREAK * 0.32);
  float w = bulb(q.y), side = abs(q.x);
  float inside = smoothstep(px, -px, side - w + 0.03) * step(abs(q.y), 0.76);
  o = lay(o, mix(uColorA, uColorB, 0.6), smoothstep(px, -px, side - w) * step(abs(q.y), 0.8) * 0.16);
  // the two heaps; their areas trade places as the sand falls
  float grain = noise(vec3(q * 46.0, 1.0));
  float topLine = mix(0.6, 0.02, sqrt(flow)) - 0.13 * (1.0 - side / 0.5) * smoothstep(0.0, 0.1, flow) * (1.0 - flow);
  float top = step(0.0, q.y) * smoothstep(px, -px, q.y - topLine) * inside;
  float heap = -0.78 + 0.66 * pow(flow, 0.7) * (1.0 - 0.72 * side / 0.5 * (1.0 - 0.45 * flow));
  float low = step(q.y, 0.0) * smoothstep(px, -px, q.y - heap) * inside;
  float sand = max(top, low);
  float lit = 0.35 + 0.65 * smoothstep(0.5, -0.4, q.x) + 0.25 * (grain - 0.5);
  float near = exp(-abs(q.y - (q.y > 0.0 ? topLine : heap)) * 9.0);
  vec3 c = mix(uColorA, uColorB, clamp(lit + near * 0.35, 0.0, 1.0));
  c = mix(c, vec3(1.0), step(0.86, grain) * 0.45 * (1.0 - DULL));
  o = lay(o, c, sand);
  // the falling thread
  float busy = step(0.001, flow) * step(flow, 0.995) * (1.0 - flip) * (1.0 - CALM * (1.0 - DULL));
  float thread = smoothstep(0.02 + 0.014 * STREAM + px, 0.008, side) * step(q.y, 0.05) * step(heap, q.y);
  float beads = 0.55 + 0.45 * noise(vec3(q.x * 30.0, q.y * 16.0 + t * 9.0, 2.0));
  beads = mix(beads, step(0.5, fract(q.y * 4.0 + t * 3.0)), max(TOOL, WAIT));
  o = lay(o, mix(uColorB, vec3(1.0), 0.35), thread * beads * busy);
  o = lay(o, uColorB, exp(-length(q - vec2(0.0, heap)) * 8.0) * 0.5 * busy);
  // error: the glass cracks and sand leaks from the side
  float crack = abs(q.x - 0.28 - 0.05 * sin(q.y * 34.0) - 0.3 * (q.y + 0.4));
  o = lay(o, vec3(1.0), BREAK * smoothstep(0.014 + px, 0.0, crack) * inside * step(q.y, 0.0));
  float rim = smoothstep(0.03 + px, 0.012, abs(side - w)) * step(abs(q.y), 0.79);
  o = lay(o, mix(uColorB, vec3(1.0), 0.35), rim * 0.75);
  float shine = smoothstep(0.03, 0.0, abs(q.x + w * 0.66)) * smoothstep(0.1, 0.25, abs(q.y)) * smoothstep(0.68, 0.5, abs(q.y));
  o = lay(o, vec3(1.0), shine * 0.6 * (1.0 - 0.6 * DULL));
  vec2 cap = abs(vec2(q.x, abs(q.y) - 0.83)) - vec2(0.5, 0.045);
  float plate = smoothstep(px, -px, length(max(cap, 0.0)) - 0.025);
  o = lay(o, mix(uColorA * 0.55, uColorB, smoothstep(0.5, -0.5, q.x) * 0.75 + 0.2 * step(0.0, cap.y)), plate);
  o.a *= 1.0 - smoothstep(0.93, 1.0, length(uv));
  vec3 outCol = clamp(o.rgb, 0.0, 1.0);
  float alpha = o.a;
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
    a: [0.49, 0.447, 0.588],
    b: [0.835, 0.796, 0.902],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.851, 0.4, 0.102],
    b: [1, 0.863, 0.549],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.047, 0.525, 0.776],
    b: [0.592, 0.969, 0.918],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.8, 0.247, 0.227],
    b: [1, 0.749, 0.361],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.392, 0.475, 0.651],
    b: [0.796, 0.855, 0.949],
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
 * Hourglass: glowing sand running through glass.
 * With `progress` set, the sand shows exactly how much is left; without it, the glass turns over.
 */
export class OrbuxHourglass extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(var(--orbux-color-2,#ffd98a),var(--orbux-color,#d9771a));clip-path:polygon(18% 6%,82% 6%,54% 50%,82% 94%,18% 94%,46% 50%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-hourglass')) {
  customElements.define('orbux-hourglass', OrbuxHourglass);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-hourglass': OrbuxHourglass;
  }
}
