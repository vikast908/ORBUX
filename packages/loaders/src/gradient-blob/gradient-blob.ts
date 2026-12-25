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

float melt(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * h * k / 6.0;
}

vec4 dropAt(float i, float t) {
  float phase = i * 1.5708;
  // thinking: four drops wander through each other
  vec3 c = vec3(sin(t * 0.9 + phase), cos(t * 0.7 + phase * 1.9), sin(t * 0.6 + phase * 2.7) * 0.6);
  vec4 roam = vec4(c * 0.36 * (0.5 + uMove.x), 0.40 - i * 0.035);
  // streaming: they queue up and travel left to right
  float u = fract(t * 0.22 + i * 0.25);
  float x = u * 2.0 - 1.0;
  vec4 run = vec4(x * 0.82, 0.10 * sin(x * 5.0 + t), 0.0, 0.08 + 0.27 * pow(sin(u * 3.14159), 0.8));
  // tool calls: separate satellites on an even orbit
  float a = phase + t * 1.1;
  vec4 orbit = vec4(cos(a) * 0.62, sin(a) * 0.62, 0.0, 0.235 + 0.05 * sin(t * 4.0 + phase));
  // waiting: a loose ring around nothing
  float w = phase - t * 0.3;
  vec4 ring = vec4(cos(w) * 0.5, sin(w) * 0.5, 0.0, 0.30 + 0.025 * sin(t * 1.7));
  // done: one calm sphere. error: thrown apart, uneven
  vec4 whole = vec4(c * 0.05, 0.66);
  float s = hash(vec3(i, 3.0, 7.0));
  vec4 burst = vec4(cos(phase + s * 2.0) * (0.42 + 0.26 * s), sin(phase + s * 2.0) * (0.42 + 0.26 * s), 0.0, 0.16 + 0.22 * hash(vec3(i, 9.0, 1.0)));
  vec4 d = mix(roam, run, uMove.y);
  d = mix(d, orbit, uMove.z);
  d = mix(d, ring, uMove.w);
  d = mix(d, whole, uPose.x);
  return mix(d, burst, uPose.y);
}

vec4 drops[4];
float gel(vec3 p, float k) {
  float d = length(p - drops[0].xyz) - drops[0].w;
  d = melt(d, length(p - drops[1].xyz) - drops[1].w, k);
  d = melt(d, length(p - drops[2].xyz) - drops[2].w, k);
  return melt(d, length(p - drops[3].xyz) - drops[3].w, k);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  drops[0] = dropAt(0.0, t);
  drops[1] = dropAt(1.0, t);
  drops[2] = dropAt(2.0, t);
  drops[3] = dropAt(3.0, t);
  float k = mix(0.62, 0.16, max(uMove.z, uPose.y));
  k = mix(k, 0.7, uMove.w);
  vec2 p = uv * 1.02 / (1.0 + uPose.z * 0.04 * sin(t * 1.7));

  vec3 pos = vec3(p, 1.3);
  float dist = 1.0, nearest = 1.0;
  for (int i = 0; i < 28; i++) {
    dist = gel(pos, k);
    nearest = min(nearest, dist);
    if (dist < 0.003 || pos.z < -1.2) break;
    pos.z -= dist * 0.9;
  }

  vec3 outCol = mix(uColorA, uColorB, 0.5);
  float body = 1.0 - smoothstep(0.0, px * 1.6, nearest - 0.003);
  float glow = exp(-max(nearest, 0.0) * 9.0) * 0.22 * (1.0 - smoothstep(0.8, 1.0, length(uv)));
  if (body > 0.0) {
    vec2 e = vec2(0.01, 0.0);
    float here = gel(pos, k);
    vec3 n = normalize(vec3(gel(pos + e.xyy, k), gel(pos + e.yxy, k), gel(pos + e.yyx, k)) - here);
    vec3 hot = mix(uColorB, vec3(1.0, 0.96, 0.9), 0.65);
    // light travels through the gel: thin parts and undersides glow warmer
    float depth = clamp(-gel(pos - vec3(0.0, 0.0, 0.38), k) * 3.2, 0.0, 1.0);
    float ramp = clamp(0.5 + 0.55 * n.y * 0.8 - 0.35 * n.x + (pos.y - pos.x) * 0.35, 0.0, 1.0);
    vec3 col = mix(uColorB, uColorA, ramp * 0.85 + 0.1);
    col = mix(col, uColorA * 0.62, depth * 0.38 * (1.0 - ramp * 0.5));
    col += hot * pow(clamp(dot(n, normalize(vec3(0.55, -0.7, 0.35))), 0.0, 1.0), 2.0) * 0.5;
    float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.4);
    vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.02, 0.3, 0.6) + n.z * 0.9 + n.y * 0.3));
    col += rim * mix(hot, film, 0.4) * 0.6;
    vec3 bounce = reflect(vec3(0.0, 0.0, -1.0), n);
    col += smoothstep(0.93, 0.985, dot(bounce, normalize(vec3(-0.45, 0.75, 0.5)))) * 0.55 * (1.0 - uPose.w);
    col /= 1.0 + dot(col, vec3(0.3, 0.59, 0.11)) * 0.24;
    outCol = mix(outCol, pow(max(col, 0.0), vec3(0.92)), body);
  }
  gl_FragColor = vec4(outCol, max(body, glow));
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
    a: [0.361, 0.373, 0.62],
    b: [0.663, 0.643, 0.847],
    move: [0.1, 0, 0, 0],
    pose: [0.6, 0, 0.6, 0],
  },
  thinking: {
    a: [0.478, 0.302, 1],
    b: [1, 0.616, 0.541],
    move: [0.5, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.11, 0.553, 0.941],
    b: [0.498, 0.941, 0.878],
    move: [0.8, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.941, 0.392, 0.173],
    b: [1, 0.82, 0.4],
    move: [0.6, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.447, 0.533, 0.71],
    b: [0.812, 0.863, 0.949],
    move: [0.25, 0, 0, 1],
    pose: [0, 0, 0.6, 0],
  },
  done: {
    a: [0.086, 0.659, 0.4],
    b: [0.659, 0.961, 0.706],
    move: [0.2, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: { a: [0.851, 0.137, 0.22], b: [1, 0.58, 0.408], move: [0.6, 0, 0, 0], pose: [0, 1, 0, 0] },
  cancelled: {
    a: [0.455, 0.463, 0.494],
    b: [0.725, 0.733, 0.761],
    move: [0.1, 0, 0, 0],
    pose: [0.75, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Gradient Blob: soft gel drops lit from inside. They melt together, run in a
 * line, orbit separately, or pull into one sphere depending on state.
 */
export class OrbuxGradientBlob extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 38% 32%,var(--orbux-color-2,#ffb199),var(--orbux-color,#7a4dff) 78%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.4 + (this.#now[6] ?? 0) * 0.8;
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
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-gradient-blob')) {
  customElements.define('orbux-gradient-blob', OrbuxGradientBlob);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-gradient-blob': OrbuxGradientBlob;
  }
}
