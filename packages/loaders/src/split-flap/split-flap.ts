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

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}

// Ten letters built from strokes, in a cell of about one unit.
float letter(vec2 q, float k) {
  vec2 b = vec2(0.27, 0.36);
  vec2 a = abs(q);
  float ring = abs(box(q, b, 0.2));
  float posts = length(vec2(a.x - b.x, max(a.y - b.y, 0.0)));
  float stem = length(vec2(q.x + b.x, max(a.y - b.y, 0.0)));
  float mid = length(vec2(max(a.x - b.x, 0.0), q.y));
  float bowl = min(stem, abs(box(q - vec2(0.0, 0.18), vec2(b.x, 0.18), 0.16)));
  if (k < 0.5) return ring;
  if (k < 1.5) return min(bowl, seg(q, vec2(-0.02, 0.0), vec2(b.x, -b.y)).x);
  if (k < 2.5) return min(bowl, abs(box(q + vec2(0.0, 0.18), vec2(b.x, 0.18), 0.16)));
  if (k < 3.5) return q.y > 0.0 ? posts : ring;
  if (k < 4.5) return seg(a, vec2(0.0), b).x;
  if (k < 5.5) return min(stem, min(mid, length(vec2(max(a.x - b.x, 0.0), a.y - b.y))));
  if (k < 6.5) return min(length(vec2(q.x, max(a.y - b.y, 0.0))), length(vec2(max(a.x - b.x, 0.0), q.y - b.y)));
  if (k < 7.5) return min(posts, seg(q, vec2(-b.x, b.y), vec2(b.x, -b.y)).x);
  if (k < 8.5) return min(seg(vec2(a.x, q.y), vec2(0.0, b.y), vec2(b.x, -b.y)).x, length(vec2(max(a.x - 0.18, 0.0), q.y + 0.12)));
  return min(posts, mid);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  vec2 size = vec2(0.332, 0.392);
  vec2 g = p / size + vec2(0.5, 0.0), id = floor(g);
  vec2 q = fract(g) - 0.5;
  float wide = id.y == 0.0 || id.y == -1.0 ? 2.0 : 1.0;
  float here = step(abs(id.x), wide) * step(-2.0, id.y) * step(id.y, 1.0);
  float h = hash(vec3(id, 1.0));
  float beat = t * 0.55 + h * 7.0;
  beat = mix(beat, t * 1.7 - id.x * 0.12 + id.y * 0.27, STREAM);
  beat = mix(beat, t * 1.3 - id.x * 0.06 + (abs(mod(floor(t * 1.3), 4.0) - id.y - 2.0) < 0.5 ? 0.0 : 100.0 - t * 1.3 + id.x * 0.06 + 0.9), TOOL);
  float k = floor(beat), f = fract(beat);
  float flip = clamp(f / mix(0.42, 0.7, STREAM), 0.0, 1.0);
  flip = mix(flip, 1.0, max(DONE, max(DULL, WAIT * step(h, 0.8))));
  flip = mix(flip, 0.3 + 0.45 * h + 0.04 * sin(t * 26.0 + h * 9.0), BREAK * step(0.35, h));
  float old = floor(hash(vec3(id, k)) * 10.0), next = floor(hash(vec3(id, k + 1.0)) * 10.0);
  // the top row of five settles on the name
  if (DONE > 0.5) next = id.y == 0.0 ? id.x + 2.0 : floor(hash(vec3(id, 3.0)) * 10.0);
  float s = flip * flip * 2.0;
  float squash = 1.0, show = next, moving = 0.0;
  if (q.y > 0.0) {
    if (s < 1.0 && q.y < 0.46 * (1.0 - s)) { squash = 1.0 - s; show = old; moving = s; }
  } else {
    show = old;
    if (s > 1.0 && -q.y < 0.46 * (s - 1.0)) { squash = s - 1.0; show = next; moving = 2.0 - s; }
  }
  vec2 e = vec2(q.x, q.y / max(squash, 0.05));
  float card = box(q * size, vec2(0.43, 0.46) * size, 0.028);
  float lit = q.y > 0.0 ? 0.72 + 0.5 * e.y : 0.62 + 0.4 * e.y;
  vec3 face = mix(uColorA * 0.3, uColorA * 0.95, clamp(lit, 0.0, 1.0)) * (1.0 - 0.4 * moving);
  o = lay(o, face, fill(card) * here);
  float ink = letter(vec2(e.x, e.y * 1.05) / 0.92, show) * 0.92 - 0.052;
  float stroke = smoothstep(1.3, -1.3, ink * size.x / px) * step(abs(q.y), 0.44);
  float on = 0.84 + 0.16 * DONE - 0.35 * WAIT * (0.5 + 0.5 * sin(t * 2.0 + id.x));
  o = lay(o, mix(uColorB, vec3(1.0), 0.45 * (1.0 - DULL)), stroke * fill(card) * here * on * (1.0 - 0.45 * moving));
  // the gap across the middle, and its hinges
  o = lay(o, uColorA * 0.1, line(q.y * size.y, 0.006) * fill(card) * here);
  o = lay(o, mix(uColorA, uColorB, 0.5), fill(box(vec2(abs(q.x) - 0.43, q.y) * size, vec2(0.009, 0.026), 0.004)) * here);
  o = lay(o, uColorB, line(card + 0.004, 0.004) * step(0.0, q.y) * here * 0.35);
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
    a: [0.306, 0.345, 0.502],
    b: [0.839, 0.871, 0.949],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.29, 0.31, 0.69],
    b: [1, 0.89, 0.627],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.09, 0.412, 0.604],
    b: [0.659, 0.984, 0.933],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.604, 0.29, 0.118],
    b: [1, 0.855, 0.455],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.298, 0.384, 0.565],
    b: [0.816, 0.871, 0.965],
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
 * Split Flap: an old airport board whose letters flip as text arrives.
 * Flaps stick halfway on error, and the board settles when done.
 */
export class OrbuxSplitFlap extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(transparent 48%,#0008 49% 51%,transparent 52%) 0 0/100% 25%,repeating-linear-gradient(90deg,var(--orbux-color,#343c78) 0 18%,transparent 19% 20%);clip-path:polygon(20% 8%,80% 8%,80% 28%,96% 28%,96% 72%,80% 72%,80% 92%,20% 92%,20% 72%,4% 72%,4% 28%,20% 28%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-split-flap')) {
  customElements.define('orbux-split-flap', OrbuxSplitFlap);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-split-flap': OrbuxSplitFlap;
  }
}
