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

float box(vec2 p, vec2 b, float corner) {
  vec2 d = abs(p) - b + corner;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner;
}

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}

// One tube: unlit glass, a coloured glow and a hot core.
vec4 tube(vec4 o, float d, float on, vec3 tint) {
  o = lay(o, tint, exp(-max(d, 0.0) * 8.5) * 0.52 * on);
  o = lay(o, mix(tint * 0.4, vec3(0.6), 0.3), fill(d - 0.031) * 0.6);
  o = lay(o, tint, fill(d - 0.03) * on);
  return lay(o, mix(tint, vec3(1.0), 0.85), smoothstep(0.024, 0.004, d) * on);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  vec3 warm = mix(uColorA, vec3(1.0), 0.08), cool = uColorB;
  float buzz = 0.93 + 0.07 * sin(t * 40.0) * ENERGY;
  float drop0 = step(0.42, hash(vec3(floor(t * 12.0), 1.0, 1.0))), drop1 = step(0.55, hash(vec3(floor(t * 9.0), 4.0, 1.0)));
  float dead = 1.0 - 0.97 * DULL;
  // the bubble, open at the tail
  vec2 q = p - vec2(0.0, 0.1);
  float b = box(q, vec2(0.76, 0.52), 0.3);
  float gap = step(abs(q.x + 0.32), 0.115) * step(q.y, 0.0);
  float bubble = mix(abs(b), 9.0, gap);
  bubble = min(bubble, length(q - vec2(-0.435, -0.52)));
  bubble = min(bubble, length(q - vec2(-0.205, -0.52)));
  bubble = min(bubble, min(seg(q, vec2(-0.435, -0.52), vec2(-0.47, -0.84)).x, seg(q, vec2(-0.47, -0.84), vec2(-0.205, -0.52)).x));
  float on = buzz * mix(1.0, 0.45 + 0.25 * sin(t * 1.8), WAIT) * mix(1.0, drop0 * 0.9 + 0.06, BREAK) * dead;
  // wall clips and the shadow of the cable
  o = lay(o, uColorA * 0.35, fill(box(vec2(abs(q.x) - 0.76, q.y), vec2(0.045, 0.02), 0.008)) * 0.9);
  o = tube(o, bubble, on, warm);
  // three handwritten lines, lit one after another
  for (int i = 0; i < 3; i++) {
    float k = float(i), y = 0.24 - 0.235 * k;
    float len = 0.47 - 0.1 * step(1.5, k), left = -0.47;
    float end = left + len * 2.0 * mix(1.0, clamp(fract(t * 0.55) * 3.6 - k, 0.0, 1.0), STREAM);
    float x = clamp(q.x, left, end);
    float wave = 0.05 * sin(x * 21.0 + k * 2.0);
    float slope = 1.05 * cos(x * 21.0 + k * 2.0);
    float d = length(vec2((q.y - y - wave) / sqrt(1.0 + slope * slope), q.x - x));
    float turn = fract(t * 0.4) * 4.2;
    float lit = smoothstep(k, k + 0.12, turn);
    lit = mix(lit, 1.0, max(STREAM, max(DONE, TOOL)));
    lit = mix(lit, 0.16, WAIT) * step(left + 0.01, end);
    lit = mix(lit, mix(drop1, 1.0 - drop0, mod(k, 2.0)), BREAK) * dead;
    o = tube(o, d, clamp(lit * buzz, 0.0, 1.0), cool);
  }
  // a small star beside the last line
  vec2 s = q - vec2(0.44, -0.23);
  float a = atan(s.x, s.y), five = 1.2566371;
  float f = abs(mod(a + five * 0.5, five) - five * 0.5);
  vec2 e = vec2(sin(f), cos(f)) * length(s);
  float star = seg(e, vec2(0.0, 0.135), vec2(0.0345, 0.0475)).x;
  float blink = mix(0.25 + 0.75 * step(0.75, fract(t * 0.4)), step(0.45, fract(t * 1.9)), TOOL);
  blink = mix(blink, 1.0, DONE) * (1.0 - 0.8 * WAIT) * (1.0 - BREAK) * dead;
  o = tube(o, star, blink, mix(warm, cool, 0.35));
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
    a: [0.478, 0.455, 0.847],
    b: [0.659, 0.737, 0.965],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [1, 0.184, 0.557],
    b: [0.373, 0.914, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.122, 0.486, 1],
    b: [0.361, 0.973, 0.816],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [1, 0.353, 0.122],
    b: [1, 0.824, 0.247],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.373, 0.498, 0.816],
    b: [0.663, 0.776, 1],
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
 * Neon Sign: a speech bubble bent from glowing glass tubes.
 * The lines light in order as it writes, and it buzzes on error.
 */
export class OrbuxNeonSign extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'border:4px solid var(--orbux-color,#ff2f8e);border-radius:34%;box-sizing:border-box;box-shadow:0 0 14px var(--orbux-color,#ff2f8e);background:linear-gradient(transparent 44%,var(--orbux-color-2,#6df0ff) 45% 50%,transparent 51%) center/60% 100% no-repeat;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-neon-sign')) {
  customElements.define('orbux-neon-sign', OrbuxNeonSign);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-neon-sign': OrbuxNeonSign;
  }
}
