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

float surface(vec3 d, float t) {
  float roll = noise(d * 1.9 + vec3(t * 0.35, -t * 0.28, t * 0.2)) - 0.5;
  float h = roll * 0.34 * (0.45 + uMove.x) * (1.0 - uPose.x);
  // streaming: waves run across the drop in one direction
  h += uMove.y * 0.045 * sin(d.x * 11.0 - t * 5.0 + roll * 5.0);
  // waiting: slow rings spread from the point facing the viewer
  h += uMove.w * 0.03 * sin(acos(clamp(d.z, -1.0, 1.0)) * 13.0 - t * 2.4);
  // error: ferrofluid spikes
  float spike = smoothstep(0.38, 0.86, noise(d * 3.1 + 4.0));
  h += uPose.y * (0.3 * spike - 0.12);
  return h;
}

float drop(vec3 p, float t) { return length(p) - 0.94 - surface(normalize(p), t); }

// A photographer's light tent: dark horizon, broad overhead box, two strips.
vec3 studio(vec3 d) {
  float up = d.y;
  float sky = smoothstep(-0.05, 0.75, up);
  float floorLight = smoothstep(-0.1, -0.95, up) * 0.42;
  vec3 col = mix(vec3(0.02), mix(uColorA, vec3(1.0), 0.18) * 0.8, sky);
  col += uColorB * floorLight;
  col += vec3(1.0) * smoothstep(0.55, 0.66, up) * smoothstep(0.55, 0.4, abs(d.x + 0.15)) * 0.95;
  col += mix(uColorB, vec3(1.0), 0.55) * smoothstep(0.1, 0.05, abs(d.x - 0.72)) * smoothstep(0.75, 0.5, abs(up)) * 0.9;
  col += mix(uColorA, vec3(1.0), 0.3) * smoothstep(0.07, 0.03, abs(d.x + 0.86)) * smoothstep(0.6, 0.4, abs(up)) * 0.7;
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.8;
  vec3 pos = vec3(p, 1.7);
  float dist = 1.0, nearest = 1.0;
  for (int i = 0; i < 36; i++) {
    dist = drop(pos, t);
    nearest = min(nearest, dist);
    if (dist < 0.003 || pos.z < -0.4) break;
    pos.z -= dist * mix(0.62, 0.42, uPose.y);
  }

  vec3 outCol = vec3(0.0);
  float alpha = 1.0 - smoothstep(0.0, px * 1.6, nearest - 0.003);
  if (alpha > 0.0) {
    vec2 e = vec2(0.012, 0.0);
    float here = drop(pos, t);
    vec3 n = normalize(vec3(drop(pos + e.xyy, t), drop(pos + e.yxy, t), drop(pos + e.yyx, t)) - here);
    // tool calls: the surface locks into cut facets that step round
    vec3 cut = n; cut.xz *= rot(floor(t * 1.6) * 0.32 + smoothstep(0.55, 1.0, fract(t * 1.6)) * 0.32);
    cut = normalize(floor(cut * 2.4 + 0.5) / 2.4 + 1e-3);
    cut.xz *= rot(-floor(t * 1.6) * 0.32 - smoothstep(0.55, 1.0, fract(t * 1.6)) * 0.32);
    n = normalize(mix(n, cut, uMove.z * 0.82));
    n.z = abs(n.z);
    vec3 bounce = reflect(vec3(0.0, 0.0, -1.0), n);
    vec3 chrome = studio(bounce);
    vec3 dull = mix(uColorA, uColorB, 0.5 + 0.5 * n.y) * (0.35 + 0.45 * n.y);
    vec3 col = mix(chrome, dull, uPose.w * 0.65);
    float edge = pow(1.0 - n.z, 3.0);
    vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.62) + n.z * 1.3 + n.y * 0.4));
    col += edge * mix(uColorB, film, 0.45) * 0.4;
    outCol = pow(max(col / (1.0 + dot(col, vec3(0.3, 0.59, 0.11)) * 0.12), 0.0), vec3(0.88));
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
    a: [0.349, 0.388, 0.612],
    b: [0.561, 0.604, 0.769],
    move: [0.2, 0, 0, 0],
    pose: [0.5, 0, 0, 0],
  },
  thinking: {
    a: [0.416, 0.388, 1],
    b: [1, 0.604, 0.835],
    move: [0.6, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.122, 0.635, 0.847],
    b: [0.624, 0.961, 1],
    move: [0.45, 1, 0, 0],
    pose: [0.35, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.878, 0.478, 0.11],
    b: [1, 0.847, 0.58],
    move: [0.4, 0, 1, 0],
    pose: [0.8, 0, 0, 0],
  },
  waiting: {
    a: [0.42, 0.498, 0.639],
    b: [0.788, 0.847, 0.933],
    move: [0.2, 0, 0, 1],
    pose: [0.8, 0, 0, 0],
  },
  done: { a: [0.09, 0.627, 0.361], b: [0.714, 1, 0.808], move: [0.1, 0, 0, 0], pose: [1, 0, 0, 0] },
  error: {
    a: [0.827, 0.129, 0.173],
    b: [1, 0.604, 0.478],
    move: [0.35, 0, 0, 0],
    pose: [0.6, 1, 0, 0],
  },
  cancelled: {
    a: [0.427, 0.435, 0.467],
    b: [0.71, 0.718, 0.745],
    move: [0.3, 0, 0, 0],
    pose: [0.6, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Liquid Metal: a drop of tinted chrome reflecting a studio. State changes the
 * surface itself: it rolls, ripples, facets, spikes, or settles to a mirror ball.
 */
export class OrbuxLiquidMetal extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(180deg,#f4f6fb,color-mix(in srgb,var(--orbux-color,#7d86ff) 60%,#fff) 34%,#12141d 52%,color-mix(in srgb,var(--orbux-color,#7d86ff) 55%,#1b1e2b) 78%,#dfe4f2);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-liquid-metal')) {
  customElements.define('orbux-liquid-metal', OrbuxLiquidMetal);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-liquid-metal': OrbuxLiquidMetal;
  }
}
