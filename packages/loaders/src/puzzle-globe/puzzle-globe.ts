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

// Distance to the cut between two pieces: a straight edge with one round tab.
vec3 edge(float x, float y, float way) {
  vec2 c = vec2(way * 0.105, 0.0);
  float ring = length(vec2(x, y) - c) - 0.135;
  float d = min(max(abs(x), 0.085 - abs(y)), abs(ring) + step(way * x, -0.0) * 0.2);
  // past the edge, or inside the tab that reaches across it
  float over = way * x > 0.0 ? step(ring, 0.0) : 0.0;
  return vec3(d, over, 0.0);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = fill(r - 0.99);
  if (r < 0.999) {
    float z = sqrt(1.0 - r * r);
    vec3 n = vec3(p, z);
    n.yz *= rot(0.32);
    n.xz *= rot(t * 0.22);
    float lat = asin(clamp(n.y, -1.0, 1.0));
    vec2 g = vec2(atan(n.x, n.z) / 6.2831853 * 10.0, lat / 3.14159265 * 5.0 + 0.5);
    vec2 id = floor(g), f = fract(g);
    // look at the four cuts round this square; a tab hands the point to its neighbour
    float d = 9.0;
    vec2 own = id;
    for (int i = 0; i < 2; i++) {
      float s = float(i);
      float wayX = hash(vec3(mod(id.x + s, 10.0), id.y, 1.0)) > 0.5 ? 1.0 : -1.0;
      float wayY = hash(vec3(mod(id.x, 10.0), id.y + s, 2.0)) > 0.5 ? 1.0 : -1.0;
      vec3 ex = edge(f.x - s, f.y - 0.5, wayX), ey = edge(f.y - s, f.x - 0.5, wayY);
      d = min(d, min(ex.x, ey.x));
      if (ex.y > 0.5) own = id + vec2(s < 0.5 ? -1.0 : 1.0, 0.0);
      if (ey.y > 0.5) own = id + vec2(0.0, s < 0.5 ? -1.0 : 1.0);
    }
    own.x = mod(own.x, 10.0);
    float h = hash(vec3(own, 4.0)), h2 = hash(vec3(own, 9.0));
    float here = smoothstep(-0.75, -0.55, sin(t * 0.7 + h * 6.2831853));
    here = mix(here, 1.0, max(TOOL, max(DONE, DULL)));
    here = mix(here, smoothstep(-0.2, 0.1, sin(own.y * 1.1 + own.x * 0.628 - t * 1.8) + 0.45), STREAM);
    here = mix(here, 0.0, WAIT);
    here = mix(here, step(0.36, h), BREAK);
    float light = clamp(dot(vec3(p, z), normalize(vec3(-0.5, 0.65, 0.58))), 0.0, 1.0);
    float soft = px * 3.4 / max(min(z, cos(lat)), 0.12);
    float cut = smoothstep(0.016 + soft, 0.012, d);
    float called = TOOL * step(0.78, hash(vec3(own, floor(t * 1.4))));
    vec3 c = mix(uColorA, uColorB, 0.12 + 0.62 * h2) * (0.42 + 0.75 * light);
    c = mix(c, mix(uColorB, vec3(1.0), 0.5), clamp(called + DONE * 0.12, 0.0, 1.0));
    c = mix(c, vec3(1.0), pow(light, 24.0) * 0.45 * (1.0 - DULL));
    c *= 1.0 - 0.68 * cut;
    c = mix(c, vec3(1.0), smoothstep(0.05 + soft, 0.03, d) * (1.0 - cut) * 0.16);
    // a gap shows the hollow inside
    o = lay(o, uColorA * 0.3, body * mix(0.42, 0.2, WAIT));
    o = lay(o, mix(uColorA, uColorB, 0.55), cut * (1.0 - here) * body * 0.75);
    o = lay(o, c, here * body);
    o = lay(o, uColorB, pow(1.0 - z, 3.0) * body * 0.5);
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
    a: [0.329, 0.369, 0.604],
    b: [0.737, 0.776, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.29, 0.251, 0.878],
    b: [0.706, 0.737, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.447, 0.753],
    b: [0.486, 0.965, 0.863],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.737, 0.267, 0.063],
    b: [1, 0.812, 0.4],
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
 * Puzzle Globe: a ball made of jigsaw pieces that click into place.
 * It is whole when the work is done, and pieces are missing on error.
 */
export class OrbuxPuzzleGlobe extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:conic-gradient(var(--orbux-color,#4a48e8) 25%,var(--orbux-color-2,#a8b8ff) 0 50%,var(--orbux-color,#4a48e8) 0 75%,var(--orbux-color-2,#a8b8ff) 0) 0 0/34% 34%;border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-puzzle-globe')) {
  customElements.define('orbux-puzzle-globe', OrbuxPuzzleGlobe);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-puzzle-globe': OrbuxPuzzleGlobe;
  }
}
