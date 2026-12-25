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
  // the flock is a few overlapping crowds that chase each other
  float crowd = 0.0;
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    vec2 c = vec2(sin(t * 0.9 + k * 1.3), cos(t * 0.7 + k * 2.1)) * vec2(0.42, 0.34);
    c = mix(c, vec2(k * 0.42 - 0.63, 0.34 * sin(t * 2.0 - k * 1.1)), STREAM);
    float a = k * 2.0944 + t * 0.8;
    c = mix(c, vec2(cos(a), sin(a)) * 0.52 * step(k, 2.5), TOOL);
    vec2 d = (p - c) * rot(t * 0.5 + k);
    d *= vec2(1.0, 1.55);
    crowd += exp(-dot(d, d) * mix(5.5, 13.0, TOOL));
  }
  float wires = 0.0;
  for (int i = 0; i < 3; i++) {
    float y = -0.42 + float(i) * 0.4 + 0.07 * p.x * p.x * 2.0;
    wires += smoothstep(0.055, 0.02, abs(p.y - y - 0.03)) * smoothstep(0.85, 0.7, abs(p.x));
    o = lay(o, uColorA, smoothstep(0.006 + px, 0.0, abs(p.y - y)) * WAIT * 0.5 * smoothstep(0.95, 0.7, abs(p.x)));
  }
  float ball = smoothstep(0.86, 0.82, r) * (0.42 + 0.6 * pow(min(r / 0.84, 1.0), 4.0));
  crowd = mix(crowd, wires, WAIT);
  crowd = mix(crowd, ball, CALM);
  crowd = mix(crowd, 0.34 * smoothstep(0.98, 0.7, r) + 0.7 * smoothstep(0.55, 0.8, noise(vec3(p * 3.0, t * 1.5))) * smoothstep(1.0, 0.8, r), BREAK);
  for (int i = 0; i < 4; i++) {
    float k = float(i), scale = 12.0 + k * 3.4;
    vec2 flow = vec2(noise(vec3(p * 1.6, t * 0.5 + k)), noise(vec3(p * 1.6 + 7.0, t * 0.5 + k))) - 0.5;
    vec2 q = p + flow * (0.5 + BREAK * 0.6) * (1.0 - CALM) * (1.0 - WAIT);
    q += vec2(sin(k * 2.4), cos(k * 2.4)) * t * (0.05 + STREAM * 0.28) * (1.0 - CALM) * (1.0 - WAIT);
    // each layer is turned, so the grid behind the specks never shows
    q *= rot(0.5 + k * 1.1);
    vec2 cell = floor(q * scale), f = fract(q * scale) - 0.5;
    float h = hash(vec3(cell, k)), h2 = hash(vec3(cell, k + 5.0));
    f -= (vec2(h, h2) - 0.5) * 0.55;
    // each speck is a pair of wings that beat
    f *= rot(flow.x * 6.0);
    float beat = 0.16 + 0.12 * sin(t * 14.0 * (1.0 - CALM) * (1.0 - WAIT) + h * 40.0);
    f.y += abs(f.x) * beat;
    float bird = smoothstep(0.24, 0.12, length(f * vec2(0.72, 1.7)));
    float here = smoothstep(h * 0.8, h * 0.8 + 0.12, crowd * 1.1);
    o = lay(o, mix(uColorA, uColorB, h2 * 0.75 + 0.2 * p.y), bird * here);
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
    a: [0.294, 0.341, 0.588],
    b: [0.576, 0.643, 0.863],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.29, 0.271, 0.878],
    b: [0.69, 0.482, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.031, 0.451, 0.824],
    b: [0.184, 0.839, 0.812],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.788, 0.263, 0.039],
    b: [1, 0.671, 0.18],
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
 * Murmuration: thousands of specks that flock like birds.
 * They split into groups for tool calls, perch while waiting, and form a sphere when done.
 */
export class OrbuxMurmuration extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color,#4a45e0) 0 26%,transparent 32%) 50% 50%/9% 9%;border-radius:50%;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.4 + (this.#now[6] ?? 0) * 0.9;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-murmuration')) {
  customElements.define('orbux-murmuration', OrbuxMurmuration);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-murmuration': OrbuxMurmuration;
  }
}
