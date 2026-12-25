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

float turnOf(float a) { return mod(a + 3.14159265, 6.2831853) - 3.14159265; }
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = smoothstep(1.0 + px, 1.0 - px, r);
  // lanes bunch up toward the rim, which is what makes the disc read as a ball
  float bulge = asin(min(r, 0.9999)) / 1.5707963;
  float lanes = 6.0, lane = floor(bulge * lanes), across = fract(bulge * lanes);
  float ang = atan(p.y, p.x) + 0.08 * t;
  ang += BREAK * (hash(vec3(lane, floor(t * 3.0), 2.0)) - 0.5) * 1.1;
  float wide = max(bulge, 0.08);
  float run = floor(t * 0.09);
  float step0 = mix(fract(t * 0.09) * 7.0, 7.0, CALM);
  step0 = mix(step0, 1.4 + 0.3 * sin(t), WAIT * (1.0 - CALM));
  // walk the route from the outer lane inward, keeping what belongs to this lane
  float from = 0.0, here = 0.0, there = 0.0, order = 0.0;
  float headA = 0.0, headR = 1.0;
  for (int i = 0; i < 6; i++) {
    float k = float(i), l = 5.0 - k;
    float h = hash(vec3(k, run, 3.0));
    float to = from + (0.9 + 1.5 * h) * (hash(vec3(k, run, 8.0)) > 0.5 ? 1.0 : -1.0);
    if (abs(l - lane) < 0.5) { here = from; there = to; order = k; }
    if (step0 >= k && step0 < k + 1.0) {
      float f = step0 - k;
      headA = mix(from, to, smoothstep(0.0, 0.85, f));
      headR = (l + 0.5 - smoothstep(0.85, 1.0, f)) / lanes;
    }
    from = to;
  }
  if (step0 >= 6.0) { headR = 0.0; }
  float side = sign(there - here), len = abs(there - here);
  float along = turnOf(ang - (here + there) * 0.5) * side + len * 0.5;
  float onArc = step(0.0, along) * step(along, len);
  // walls: a ring around each lane with a gap where the route crosses it
  float w = 0.12;
  float gapOut = smoothstep(0.05, 0.075, abs(turnOf(ang - here)) * wide);
  float gapIn = smoothstep(0.05, 0.075, abs(turnOf(ang - there)) * wide);
  float edge = px * lanes * 0.7;
  float wall = smoothstep(1.0 - w - edge, 1.0 - w + edge, across) * gapOut;
  wall = max(wall, smoothstep(w + edge, w - edge, across) * gapIn);
  float stops = min(abs(turnOf(ang - here + side * 0.42)), abs(turnOf(ang - there - side * 0.42)));
  stops = min(stops, abs(turnOf(ang - here + side * 1.9)));
  wall = max(wall, smoothstep(0.028 + px, 0.028 - px, stops * wide));
  if (lane < 0.5) wall *= step(0.5, across);

  float z = sqrt(max(0.0, 1.0 - r * r));
  float light = 0.45 + 0.55 * clamp(dot(vec3(p, z), normalize(vec3(-0.5, 0.65, 0.6))), 0.0, 1.0);
  o = lay(o, uColorA * (0.32 + 0.5 * light), body * (0.86 - 0.35 * WAIT));
  float called = TOOL * step(abs(mod(floor(t * 2.2), 6.0) - lane), 0.5);
  o = lay(o, uColorB, called * body * 0.45);
  float reach = clamp(step0 - order, 0.0, 1.0) / 0.85 * len;
  float route = onArc * step(along, reach) * smoothstep(0.34, 0.22, abs(across - 0.5));
  route *= mix(0.75, 0.35 + 0.65 * step(0.45, fract(along * wide * 3.2 - t * 1.8)), STREAM);
  o = lay(o, mix(uColorB, vec3(1.0), 0.25), route * body * (1.0 - 0.6 * WAIT) * (1.0 - 0.6 * BREAK));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.4 * light), wall * body * (0.95 - 0.25 * WAIT));
  float heart = CALM * exp(-r * r * 22.0);
  vec2 head = vec2(cos(headA - 0.08 * t), sin(headA - 0.08 * t)) * sin(headR * 1.5707963);
  float d = length(p - head);
  o = lay(o, uColorB, exp(-d * 9.0) * 0.8 * body);
  o = lay(o, vec3(1.0), (smoothstep(0.05 + px, 0.05 - px, d) + heart) * (1.0 - 0.6 * DULL));
  o = lay(o, uColorB, pow(1.0 - z, 3.0) * body * 0.6);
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
    a: [0.271, 0.29, 0.541],
    b: [0.651, 0.69, 0.894],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.353, 0.2, 0.839],
    b: [1, 0.812, 0.478],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.373, 0.753],
    b: [0.384, 0.941, 0.878],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.659, 0.227, 0.063],
    b: [1, 0.796, 0.322],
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
 * Maze: a ball carved with paths, and a light searching for the way in.
 * The solved route stays lit, and it is complete when the work is done.
 */
export class OrbuxMaze extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-radial-gradient(circle,var(--orbux-color-2,#ffd27a) 0 3%,var(--orbux-color,#5a33d6) 4% 13%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-maze')) {
  customElements.define('orbux-maze', OrbuxMaze);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-maze': OrbuxMaze;
  }
}
