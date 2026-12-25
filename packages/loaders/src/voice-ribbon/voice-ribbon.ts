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

float strand(float x, float i, float t) {
  float k = 2.3 + i * 0.55;
  float y = sin(x * k + t * (1.5 + i * 0.28) + i * 1.9) * 0.62 + sin(x * k * 2.1 - t * (1.1 + i * 0.2) + i) * 0.3;
  // streaming: tighter waves that travel one way
  y = mix(y, sin(x * (5.0 + i * 0.5) - t * 4.2 + i * 0.55) * (0.62 + 0.38 * sin(x * 2.0 - t * 1.6 + i)), uMove.y);
  // tool calls: the wave is sampled into steps
  float s = (floor(x * 6.0) + 0.5) / 6.0;
  float stepped = sin(s * 4.0 + floor(t * 3.0) * 1.3 + i * 0.5) * (0.35 + 0.65 * hash(vec3(s * 6.0, floor(t * 3.0), 1.0)));
  y = mix(y, stepped, uMove.z);
  // error: noise instead of voice
  y = mix(y, (noise(vec3(x * 11.0, t * 6.0, i * 3.0)) - 0.5) * 2.6, uPose.y);
  y = mix(y, sin(x * 3.1416 + t * 0.7 + i * 0.12) * 0.55, uPose.x);
  return y * (0.10 + 0.46 * uMove.x) * (1.0 - 0.93 * uMove.w);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.84 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  float z = sqrt(max(0.0, 1.0 - r * r));
  float body = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
  float x = p.x * (1.0 + 0.25 * (1.0 - z));
  float hold = pow(max(0.0, 1.0 - x * x), 1.4);
  float thin = max(0.011, px * 0.9);

  vec3 light = vec3(0.0);
  float sum = 0.0;
  float top = -2.0, bottom = 2.0;
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float y = strand(x, k, t) * hold;
    top = max(top, y); bottom = min(bottom, y);
    float off = abs(p.y - y);
    float glow = (thin / (off + thin * 0.6)) * 0.62 + exp(-off * 13.0) * 0.16;
    glow *= smoothstep(0.97, 0.55, abs(p.x));
    vec3 c = mix(uColorA, uColorB, k / 5.0);
    light += c * glow; sum += glow;
  }
  // translucent body between the outermost strands
  float fill = smoothstep(-0.02, 0.05, top - p.y) * smoothstep(-0.02, 0.05, p.y - bottom) * smoothstep(1.0, 0.6, abs(p.x));
  vec3 veil = mix(uColorA, uColorB, clamp((p.y - bottom) / max(top - bottom, 0.02), 0.0, 1.0));
  light += veil * fill * 0.42; sum += fill * 0.42;
  vec3 hue = light / max(sum, 1e-3);
  vec3 outCol = mix(hue, vec3(1.0), smoothstep(0.9, 2.6, sum) * 0.75 * (1.0 - uPose.w));
  float alpha = clamp(sum * 0.95, 0.0, 1.0);

  float rim = pow(1.0 - z, 3.0) * 0.75 + 0.05;
  vec3 shell = mix(uColorA, uColorB, 0.5 + 0.5 * p.y);
  outCol = mix(outCol, shell, rim * (1.0 - alpha) / max(rim * (1.0 - alpha) + alpha, 1e-3));
  alpha = alpha + rim * (1.0 - alpha);
  float key = pow(max(dot(reflect(vec3(0.0, 0.0, -1.0), vec3(p, z)), normalize(vec3(-0.55, 0.72, 0.45))), 0.0), 40.0) * 0.5;
  outCol = mix(outCol, vec3(1.0), key * (1.0 - uPose.w));
  alpha = max(alpha, key) * body;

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
    a: [0.353, 0.373, 0.682],
    b: [0.655, 0.627, 0.902],
    move: [0.12, 0, 0, 0],
    pose: [0.5, 0, 0.5, 0],
  },
  thinking: {
    a: [0.357, 0.302, 1],
    b: [1, 0.478, 0.816],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.047, 0.518, 0.902],
    b: [0.361, 0.961, 0.839],
    move: [0.95, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.918, 0.353, 0.078],
    b: [1, 0.796, 0.302],
    move: [0.75, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.392, 0.502, 0.706],
    b: [0.737, 0.824, 0.957],
    move: [0.2, 0, 0, 1],
    pose: [0, 0, 1, 0],
  },
  done: {
    a: [0.075, 0.627, 0.361],
    b: [0.553, 0.961, 0.659],
    move: [0.4, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: { a: [0.816, 0.11, 0.18], b: [1, 0.502, 0.345], move: [0.8, 0, 0, 0], pose: [0, 1, 0, 0] },
  cancelled: {
    a: [0.455, 0.463, 0.498],
    b: [0.675, 0.682, 0.714],
    move: [0.05, 0, 0, 0.7],
    pose: [0.6, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Voice Ribbon: strands of sound crossing a clear glass shell. Call `pulse()` as
 * audio or tokens arrive and the strands swell with it.
 */
export class OrbuxVoiceRibbon extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(transparent 44%,var(--orbux-color,#5b4dff) 47%,var(--orbux-color-2,#ff7ad0) 53%,transparent 56%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-voice-ribbon')) {
  customElements.define('orbux-voice-ribbon', OrbuxVoiceRibbon);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-voice-ribbon': OrbuxVoiceRibbon;
  }
}
