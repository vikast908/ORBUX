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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.8 / (1.0 + uPose.z * 0.03 * sin(t * 1.4));
  float r = length(p);

  vec3 outCol = mix(uColorA, uColorB, 0.5 - p.y * 0.4);
  float alpha = exp(-3.6 * max(r - 1.0, 0.0)) * (1.0 - smoothstep(0.82, 1.0, length(uv)));
  alpha *= 0.18 + 0.16 * uMove.x;

  if (r < 1.0 + px) {
    float z = sqrt(max(0.0, 1.0 - r * r));
    vec3 n = vec3(p, z);
    vec3 ray = refract(vec3(0.0, 0.0, -1.0), n, 0.82);
    float stride = -2.0 * dot(n, ray) / 18.0;
    vec3 pos = n - ray * stride * 0.5;
    vec3 light = vec3(0.0);
    for (int i = 0; i < 18; i++) {
      pos += ray * stride;
      vec3 q = pos;
      // error: the sky tears into horizontal slips
      q.x += uPose.y * (hash(vec3(floor(q.y * 7.0), 2.0, 5.0)) - 0.5) * 0.9;
      q.xz *= rot(0.35 + 0.25 * sin(t * 0.17));
      q.x -= t * uMove.y * 0.7;
      // a curtain is a thin fold in the horizontal plane, extruded upwards
      float bend = noise(vec3(q.x * 1.5, q.z * 1.5, t * 0.22)) - 0.5;
      float wander = noise(vec3(q.x * 3.4 + 9.0, q.z * 3.4, t * 0.3)) - 0.5;
      float sheet = q.z * 1.9 + (bend * 2.6 + wander * 0.7) * (1.0 - 0.72 * uPose.x);
      float fold = pow(0.5 + 0.5 * cos(sheet * 3.4), 6.0);
      // rays within the curtain
      float rays = 0.55 + 0.45 * noise(vec3(q.x * 13.0, q.z * 5.0, t * 0.9));
      // tool calls: the curtain becomes separate columns that fire in turn
      float cell = q.x * 3.2;
      float fire = 0.35 + 0.65 * step(0.45, fract(hash(vec3(floor(cell), 1.0, 3.0)) + t * 0.45));
      float columns = smoothstep(0.5, 0.32, abs(fract(cell) - 0.5)) * fire * 1.7;
      rays = mix(rays, columns, uMove.z);
      // both ends dissolve, so the light floats; waiting sinks it to a low glow
      float hem = -0.3 + 0.3 * bend + 0.12 * wander;
      float height = mix(1.5, 5.5, uMove.w) - uMove.x * 0.7;
      float lift = pos.y - hem;
      float under = smoothstep(-0.62, 0.12, lift);
      float profile = under * under * exp(-max(lift, 0.0) * height);
      float d = fold * rays * profile * (0.75 + uMove.x * 0.9);
      vec3 c = mix(mix(uColorB, vec3(1.0), 0.35 * exp(-max(lift, 0.0) * 9.0)), uColorA,
                   smoothstep(0.1, 1.05, lift));
      light += c * d * stride * 5.4;
    }
    vec3 col = uColorA * 0.2 + light;
    col += pow(1.0 - z, 3.0) * mix(uColorA, uColorB, 0.5 - p.y * 0.5) * 0.75;
    vec3 bounce = reflect(vec3(0.0, 0.0, -1.0), n);
    col += pow(max(dot(bounce, normalize(vec3(-0.55, 0.72, 0.45))), 0.0), 34.0) * 0.22;
    col /= 1.0 + dot(col, vec3(0.3, 0.59, 0.11)) * 0.38;
    float body = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
    outCol = mix(outCol, pow(max(col, 0.0), vec3(0.9)), body);
    // clear glass: only the curtains and the rim are opaque
    float solid;
    // opacity is the brightest channel, so the hue stays pure on a white page
    vec3 lit = pow(max(col, 0.0), vec3(0.9));
    solid = clamp(max(lit.r, max(lit.g, lit.b)), 0.0, 1.0);
    outCol = mix(outCol, min(lit / max(solid, 0.02), 1.0), body);
    alpha = mix(alpha, solid, body);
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
    a: [0.153, 0.188, 0.42],
    b: [0.302, 0.604, 0.612],
    move: [0.12, 0, 0, 0],
    pose: [0.4, 0, 0.5, 0],
  },
  thinking: {
    a: [0.357, 0.239, 0.941],
    b: [0.31, 0.941, 0.749],
    move: [0.7, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.078, 0.396, 0.839],
    b: [0.322, 0.961, 0.894],
    move: [1, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.541, 0.184, 0.816],
    b: [1, 0.706, 0.361],
    move: [0.75, 0, 1, 0],
    pose: [0.2, 0, 0, 0],
  },
  waiting: {
    a: [0.2, 0.255, 0.478],
    b: [0.561, 0.714, 0.847],
    move: [0.3, 0, 0, 1],
    pose: [0.5, 0, 0.6, 0],
  },
  done: {
    a: [0.039, 0.49, 0.361],
    b: [0.49, 0.961, 0.608],
    move: [0.55, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.639, 0.071, 0.184],
    b: [1, 0.478, 0.302],
    move: [0.7, 0, 0, 0],
    pose: [0, 1, 0, 0],
  },
  cancelled: {
    a: [0.31, 0.322, 0.357],
    b: [0.643, 0.655, 0.686],
    move: [0.1, 0, 0, 0.4],
    pose: [0.9, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Aurora Orb: curtains of northern light hanging inside clear glass.
 * The curtains sweep, split, sink, or tear with state; supports a `progress` ring.
 */
export class OrbuxAuroraOrb extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 50% 78%,var(--orbux-color-2,#5cf2c0),var(--orbux-color,#3a35c9) 52%,transparent 74%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.3 + (this.#now[6] ?? 0) * 0.8;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-aurora-orb')) {
  customElements.define('orbux-aurora-orb', OrbuxAuroraOrb);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-aurora-orb': OrbuxAuroraOrb;
  }
}
