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
  float z = sqrt(max(0.0, 1.0 - r * r));
  // small quick glances, held still between them
  float k = floor(t * 1.1), go = smoothstep(0.0, 0.14, fract(t * 1.1));
  vec2 was = vec2(hash(vec3(k, 1.0, 1.0)), hash(vec3(k, 2.0, 1.0))) - 0.5;
  vec2 now0 = vec2(hash(vec3(k + 1.0, 1.0, 1.0)), hash(vec3(k + 1.0, 2.0, 1.0))) - 0.5;
  vec2 look = mix(was, now0, go) * vec2(0.42, 0.28) * ENERGY * 1.5 * (1.0 - STREAM * 0.7) * (1.0 - CALM);
  look += BREAK * 0.05 * vec2(sin(t * 31.0), cos(t * 27.0));
  vec2 q = p - look * z;
  float rad = length(q), a = atan(q.y, q.x);
  float open = 0.27 - 0.07 * ENERGY + 0.03 * sin(t * 0.9);
  open = mix(open, 0.38 + 0.07 * sin(t * 6.0) * sin(t * 2.3), STREAM);
  open = mix(open, 0.33, max(CALM, WAIT));
  // tool calls: the pupil becomes an aperture with six blades
  float blades = cos(0.5235988) / cos(mod(a + t * 0.8, 1.0471976) - 0.5235988);
  open *= mix(1.0, blades * (0.75 + 0.3 * smoothstep(0.3, 0.7, 0.5 + 0.5 * sin(t * 2.2))), TOOL);
  open = mix(open, 0.13 + 0.3 * abs(sin(a)) * abs(sin(a)), BREAK);
  float ring = clamp((rad - open) / max(0.86 - open, 0.05), 0.0, 1.0);
  float fibre = noise(vec3(cos(a) * 13.0, sin(a) * 13.0, ring * 2.2)) * 0.6 + noise(vec3(cos(a) * 34.0, sin(a) * 34.0, ring * 4.0)) * 0.4;
  float waveIn = 0.5 + 0.5 * sin(ring * 9.0 - t * 5.0);
  float web = noise(vec3(cos(a) * 5.0, sin(a) * 5.0, ring * 5.5 + 4.0));
  vec3 c = mix(uColorB, uColorA, smoothstep(0.05, 0.85, ring + (web - 0.5) * 0.6));
  c *= 0.45 + 1.0 * fibre;
  c = mix(c, mix(uColorB, vec3(1.0), 0.45), smoothstep(0.55, 0.85, fibre) * (1.0 - ring) * 0.85);
  c = mix(c, uColorB, STREAM * pow(waveIn, 4.0) * 0.6);
  // the ragged collar around the pupil, and the dark ring at the edge
  c = mix(c, uColorB * 1.05, smoothstep(0.09, 0.0, abs(ring - 0.17 - 0.08 * (web - 0.5))) * 0.6);
  c *= 1.0 - 0.88 * smoothstep(0.74, 0.99, r);
  c *= 0.75 + 0.45 * smoothstep(0.6, -0.8, p.y);
  float pupil = smoothstep(open + 0.025 + px, open - px, rad);
  c = mix(c, vec3(0.012, 0.014, 0.035) + uColorA * 0.06, pupil);
  float w = smoothstep(0.17, 0.12, length((p - vec2(-0.3, 0.38)) * vec2(1.0, 1.25)));
  float w2 = smoothstep(0.075, 0.045, length(p - vec2(0.27, -0.33)));
  c = mix(c, vec3(1.0), (w * 0.92 + w2 * 0.45) * (1.0 - 0.65 * DULL));
  c += pow(1.0 - z, 4.0) * uColorB * 0.35;
  o = lay(o, c, body);
  // lids: a full circle when open, a line when shut
  float beat = fract(t * 0.42);
  float blink = smoothstep(0.0, 0.07, beat) * smoothstep(0.22, 0.11, beat) * max(WAIT, 0.0);
  float lid = mix(1.0, mix(0.78, 0.0, blink), max(WAIT, 0.0));
  lid = mix(lid, 0.3, DULL);
  float shut = abs(p.y) - lid * sqrt(max(0.0, 1.0 - p.x * p.x));
  float lidOn = max(WAIT, DULL);
  o.a *= mix(1.0, smoothstep(px, -px, shut), lidOn);
  o = lay(o, mix(uColorA, uColorB, 0.4), smoothstep(0.022 + px, 0.0, abs(shut)) * body * lidOn);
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
    a: [0.298, 0.361, 0.58],
    b: [0.706, 0.776, 0.937],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.169, 0.294, 0.878],
    b: [0.553, 0.953, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.498, 0.62],
    b: [0.545, 1, 0.851],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.722, 0.29, 0.047],
    b: [1, 0.839, 0.369],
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
 * Iris: a detailed eye that shows where the agent's attention is.
 * It looks around while thinking, focuses for tool calls, and blinks while waiting.
 */
export class OrbuxIris extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,#05060c 0 26%,var(--orbux-color-2,#7ff0ff) 30%,var(--orbux-color,#2b4be0) 62%,#0a0d22 68%,transparent 70%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-iris')) {
  customElements.define('orbux-iris', OrbuxIris);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-iris': OrbuxIris;
  }
}
