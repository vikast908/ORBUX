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

// A line of half-width w along the zero of d.
float line(float d, float w) { return fill(abs(d) - w); }

float box(vec2 p, vec2 b, float corner) {
  vec2 d = abs(p) - b + corner;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  vec2 lamp = vec2(0.0, 0.46);
  float turn = t * mix(1.1, 2.6, STREAM);
  turn = mix(turn, 0.35, max(DONE, DULL));
  float power = 1.0 - 0.94 * DULL;
  power = mix(power, step(0.45, fract(t * 1.6)), TOOL);
  power = mix(power, step(0.62, hash(vec3(floor(t * 9.0), 1.0, 1.0))) * 0.8, BREAK);
  vec2 q = p - lamp;
  // two beams turn together; each is long when side on and flares when it faces us
  for (int i = 0; i < 2; i++) {
    float a = turn + float(i) * 3.14159265;
    float cx = cos(a), toward = sin(a);
    vec2 dir = normalize(vec2(cx, -0.16 * toward));
    float along = dot(q, dir), off = abs(dot(q, vec2(-dir.y, dir.x)));
    float wide = 0.022 + along * (0.17 + 0.25 * (1.0 - abs(cx)));
    float beam = smoothstep(wide, wide * 0.35, off) * step(0.0, along) * exp(-along * mix(2.6, 0.75, abs(cx)));
    o = lay(o, mix(uColorB, vec3(1.0), 0.18), beam * power * (0.42 + 0.42 * abs(cx)) * smoothstep(1.0, 0.86, r));
    float flare = pow(max(-toward, 0.0), 14.0);
    o = lay(o, mix(uColorB, vec3(1.0), 0.5), exp(-length(q) * 4.5) * flare * power * 0.9);
  }
  o = lay(o, uColorB, exp(-length(q) * 6.0) * 0.65 * power);
  // sea, clipped to the orb
  float ball0 = fill(r - 0.96);
  float swell = (0.018 + 0.02 * ENERGY + 0.045 * BREAK) * (1.0 - 0.6 * DONE);
  for (int i = 0; i < 4; i++) {
    float k = float(i), y = -0.43 - 0.13 * k;
    float w = y + swell * (1.0 + 0.3 * k) * (sin(p.x * (9.0 - k) + t * (1.4 + 0.3 * k) + k * 2.0) + 0.5 * sin(p.x * 17.0 - t * 1.9 + k));
    vec3 c = mix(mix(uColorA, uColorB, 0.3), uColorA * 0.28, k / 3.0);
    o = lay(o, c, fill(p.y - w) * ball0);
    o = lay(o, mix(uColorB, vec3(1.0), 0.3), line(p.y - w, 0.006) * ball0 * 0.6);
    float glit = step(0.62, noise(vec3(p.x * 16.0, k * 3.0, t * 1.5))) * smoothstep(0.05, 0.0, abs(p.y - w + 0.045));
    o = lay(o, uColorB, glit * exp(-abs(p.x) * 2.0) * power * 0.75 * ball0);
    if (i == 0) {
      // rock and tower stand behind the nearer waves
      float hill = -0.4 + 0.17 * exp(-p.x * p.x * 9.0) + 0.05 * noise(vec3(p.x * 9.0, 1.0, 1.0)) - 0.55 * max(abs(p.x) - 0.26, 0.0);
      float rough = noise(vec3(p * 13.0, 2.0));
      o = lay(o, mix(uColorA * 0.18, mix(uColorA, vec3(0.6), 0.35), rough * 0.75 + 1.2 * (p.y + 0.5)), fill(max(p.y - hill, abs(p.x) - 0.56)) * ball0 * step(-0.62, p.y));
      float house = box(p - vec2(0.24, -0.17), vec2(0.1, 0.075), 0.005);
      float roof = max(abs(p.x - 0.24) * 0.6 + (p.y + 0.02) * 0.9 - 0.012, -0.1 - p.y);
      o = lay(o, mix(uColorB, vec3(1.0), 0.45) * 0.72, fill(house));
      o = lay(o, uColorA * 0.72, fill(roof));
      o = lay(o, mix(uColorB, vec3(1.0), 0.3), fill(box(p - vec2(0.24, -0.175), vec2(0.024, 0.026), 0.004)) * (1.0 - 0.8 * DULL));
      float u = clamp((p.y + 0.28) / 0.64, 0.0, 1.0), tw = mix(0.155, 0.098, u);
      float tower = max(abs(p.x) - tw, abs(p.y - 0.04) - 0.32);
      float round0 = p.x / tw;
      float bands = step(0.5, fract((p.y + 0.28 + 0.02 * (1.0 - round0 * round0)) * 3.05));
      vec3 paint = mix(mix(uColorB, vec3(1.0), 0.72 * (1.0 - DULL)), uColorA, bands);
      o = lay(o, paint * (0.5 + 0.6 * smoothstep(1.0, -0.55, round0)), fill(tower));
      for (int j = 0; j < 2; j++) o = lay(o, uColorA * 0.2, fill(box(p - vec2(0.0, -0.13 + 0.25 * float(j)), vec2(0.018, 0.032), 0.016)));
    }
  }
  // gallery, lamp room and dome
  o = lay(o, uColorA * 0.42, fill(box(p - vec2(0.0, 0.365), vec2(0.145, 0.018), 0.006)));
  o = lay(o, mix(uColorA * 0.3, uColorB, 0.25), fill(box(p - vec2(0.0, 0.46), vec2(0.078, 0.08), 0.005)));
  o = lay(o, mix(uColorB, vec3(1.0), 0.65), fill(box(p - vec2(0.0, 0.46), vec2(0.066, 0.068), 0.005)) * (0.15 + 0.85 * power));
  o = lay(o, uColorA * 0.42, fill(max(abs(abs(p.x) - 0.032) - 0.005, abs(p.y - 0.46) - 0.075)));
  o = lay(o, uColorA * 0.42, fill(max(min(abs(abs(p.x) - 0.135) - 0.005, abs(p.y - 0.425) - 0.005), max(abs(p.x) - 0.14, abs(p.y - 0.4) - 0.03))));
  float dome = max(length(p - vec2(0.0, 0.53)) - 0.098, 0.53 - p.y);
  o = lay(o, uColorA * (0.62 + 2.4 * max(0.0, -p.x)), fill(min(dome, max(abs(p.x) - 0.007, abs(p.y - 0.66) - 0.05))));
  o = lay(o, vec3(1.0), exp(-dot(q, q) * 260.0) * power);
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
    a: [0.302, 0.373, 0.588],
    b: [0.902, 0.902, 0.855],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.784, 0.196, 0.243],
    b: [1, 0.902, 0.627],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.424, 0.706],
    b: [0.659, 0.984, 0.949],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.267, 0.055],
    b: [1, 0.878, 0.439],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.243, 0.369, 0.612],
    b: [1, 0.933, 0.722],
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
 * Lighthouse: a light turning over a dark sea.
 * The beam sweeps while waiting and shines steady when done.
 */
export class OrbuxLighthouse extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:conic-gradient(from 78deg at 50% 24%,var(--orbux-color-2,#ffe59a) 0 24deg,transparent 25deg 180deg,var(--orbux-color-2,#ffe59a) 180deg 204deg,transparent 205deg),linear-gradient(90deg,transparent 42%,var(--orbux-color,#2f4fb0) 43% 57%,transparent 58%),linear-gradient(transparent 76%,var(--orbux-color,#2f4fb0) 77%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-lighthouse')) {
  customElements.define('orbux-lighthouse', OrbuxLighthouse);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-lighthouse': OrbuxLighthouse;
  }
}
