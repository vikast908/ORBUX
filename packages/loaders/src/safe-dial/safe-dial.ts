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

// Polished metal: x runs from -1 to 1 across a rounded surface.
vec3 metal(float x) {
  float s = 0.5 + 0.5 * cos((x + 0.38) * 3.3);
  vec3 c = mix(uColorA * 0.38, mix(uColorA, uColorB, 0.85), s * s);
  return mix(c, vec3(1.0), smoothstep(0.9, 1.0, s) * 0.45 * (1.0 - DULL));
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  // the frame, and the lit vault behind the door
  float a = atan(p.x, p.y);
  o = lay(o, metal(sin(a + 2.2)) * 0.8, fill(r - 0.99));
  float warm = exp(-length(p - vec2(0.3, -0.05)) * 1.6);
  o = lay(o, mix(uColorA * 0.14, uColorB, warm * 0.95), fill(r - 0.86));
  for (int i = 0; i < 3; i++) {
    float y = -0.42 + 0.36 * float(i);
    o = lay(o, uColorA * 0.3, line(p.y - y, 0.016) * fill(r - 0.84) * step(-0.1, p.x));
    vec2 g = vec2(fract((p.x - 0.1 * float(i)) * 6.0) - 0.5, (p.y - y - 0.1) * 6.0);
    o = lay(o, mix(uColorB, vec3(1.0), 0.45), fill(box(g, vec2(0.36, 0.42), 0.06) / 6.0) * fill(r - 0.82) * step(0.0, p.x));
  }
  // the door turns on its left edge
  float c0 = mix(1.0, 0.36, DONE);
  vec2 q = vec2((p.x + 0.86) / c0 - 0.86, p.y);
  float rad = length(q), b = atan(q.x, q.y);
  float door = fill((rad - 0.86) * c0);
  float shake = BREAK * 0.05 * sin(t * 44.0);
  q *= rot(shake);
  float brushed = 0.5 + 0.5 * cos((b - 0.7) * 2.0);
  vec3 steel = mix(uColorA * 0.55, mix(uColorA, uColorB, 0.75), pow(brushed, 2.0)) * (0.92 + 0.12 * noise(vec3(rad * 60.0, b * 2.0, 1.0)));
  o = lay(o, steel * (1.0 - 0.25 * DONE), door);
  float bolt = abs(fract(b / 6.2831853 * 8.0) - 0.5) / 8.0 * 6.2831853;
  o = lay(o, mix(uColorB, vec3(1.0), 0.2), fill(length(vec2(bolt * 0.76, rad - 0.76)) - 0.036) * door);
  o = lay(o, uColorA * 0.3, line(rad - 0.645, 0.014) * door);
  // the dial: clicks from number to number
  float beat = t * 1.6, k = floor(beat);
  float from = floor(hash(vec3(k, 2.0, 2.0)) * 20.0), to = floor(hash(vec3(k + 1.0, 2.0, 2.0)) * 20.0);
  float notch = 0.31415927;
  float turn = t * 0.8;
  turn = mix(turn, mix(from, to, smoothstep(0.0, 0.55, fract(beat))) * notch, TOOL);
  turn = mix(turn, sin(t * 2.4) * 1.6, STREAM);
  turn = mix(turn, floor(sin(t * 0.7) * 1.5 + 0.5) * notch * 0.5, WAIT);
  turn = mix(turn, 0.0, max(DONE, DULL));
  vec2 g = q * rot(-turn);
  float ga = atan(g.x, g.y);
  o = lay(o, uColorA * 0.2, fill((rad - 0.6) * c0));
  float tick = abs(fract(ga / 6.2831853 * 40.0 + 0.5) - 0.5) / 40.0 * 6.2831853 * rad;
  float long0 = step(abs(fract(ga / 6.2831853 * 10.0 + 0.5) - 0.5), 0.06);
  o = lay(o, mix(uColorB, vec3(1.0), 0.45), fill(tick - 0.006 - 0.005 * long0) * step(0.5 - 0.06 * long0, rad) * step(rad, 0.575) * door);
  // a fluted knob
  float flute = 0.37 + 0.014 * cos(ga * 24.0);
  float kb = 0.5 + 0.5 * cos((b - 0.6) * 2.0);
  o = lay(o, mix(uColorA * 0.35, mix(uColorB, vec3(1.0), 0.15), kb * kb) * (0.82 + 0.18 * cos(ga * 24.0)), fill((rad - flute) * c0));
  o = lay(o, mix(uColorA * 0.6, uColorB, 0.5 + 0.5 * dot(q, vec2(-0.6, 0.8)) / 0.29), fill((rad - 0.29) * c0));
  o = lay(o, uColorA * 0.28, fill(max(abs(g.x) - 0.02, abs(g.y - 0.19) - 0.08) * c0));
  // the mark above the dial flashes when a number is found
  float found = max(TOOL * smoothstep(0.55, 0.62, fract(beat)) * smoothstep(1.0, 0.8, fract(beat)), max(DONE, STREAM * (0.5 + 0.5 * sin(t * 7.0))));
  vec2 m = q - vec2(0.0, 0.7);
  float mark = max(abs(m.x) * 0.9 + (m.y + 0.03) * -0.5, m.y - 0.045);
  o = lay(o, uColorB, exp(-length(m) * 12.0) * found * 0.9);
  o = lay(o, mix(mix(uColorA, uColorB, 0.3), vec3(1.0), 0.75 * found), fill(mark * c0));
  o = lay(o, uColorA * 0.1, smoothstep(0.1, 0.0, abs(rad - 0.86)) * DONE * step(rad, 0.86) * 0.7);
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
    a: [0.361, 0.392, 0.471],
    b: [0.812, 0.835, 0.886],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.298, 0.361, 0.58],
    b: [0.831, 0.871, 0.973],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.102, 0.478, 0.612],
    b: [0.722, 0.984, 0.949],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.541, 0.333, 0.141],
    b: [1, 0.878, 0.627],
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
 * Safe Dial: a steel vault lock that clicks to each number.
 * It rattles on error, and the door swings open when the work is done.
 */
export class OrbuxSafeDial extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color-2,#d6e0f5) 0 18%,var(--orbux-color,#4a5a80) 20% 44%,transparent 45%),repeating-conic-gradient(var(--orbux-color-2,#d6e0f5) 0 2deg,var(--orbux-color,#4a5a80) 3deg 12deg);border-radius:50%;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 0.9;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-safe-dial')) {
  customElements.define('orbux-safe-dial', OrbuxSafeDial);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-safe-dial': OrbuxSafeDial;
  }
}
