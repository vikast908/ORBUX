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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float beat = t * 0.95, k = floor(beat);
  float turn = 0.35 * sin(t * 0.6);
  float snap = mix(hash(vec3(k, 3.0, 3.0)), hash(vec3(k + 1.0, 3.0, 3.0)), smoothstep(0.0, 0.28, fract(beat))) * 6.0;
  turn = mix(turn, snap, TOOL);
  turn = mix(turn, 0.0, max(DONE, DULL));
  turn += BREAK * 0.12 * sin(t * 37.0);
  vec2 q = p * rot(turn);
  float reach = 0.31;
  // three sizes of cell keep the needles from lining up in rows
  for (int i = 0; i < 3; i++) {
    float j = float(i), scale = 9.0 + 2.3 * j;
    mat2 tilt = rot(0.5 + j * 0.9);
    vec2 g = q * tilt * scale, id = floor(g);
    float h = hash(vec3(id, j)), h2 = hash(vec3(id, j + 5.0));
    vec2 at = tilt * ((id + 0.5 + (vec2(h, h2) - 0.5) * 0.5) / scale);
    vec2 a = at - vec2(reach, 0.0), b = at + vec2(reach, 0.0);
    vec2 field = a / pow(dot(a, a) + 0.004, 1.5) - b / pow(dot(b, b) + 0.004, 1.5);
    float force = length(field);
    vec2 dir = field / max(force, 0.001);
    float ripple = STREAM * 0.55 * sin(length(at) * 11.0 - t * 6.0) + 0.16 * ENERGY * sin(t * 5.0 + h * 20.0);
    dir *= rot(ripple);
    float mess = max(BREAK, WAIT * 0.75);
    dir = normalize(mix(dir, vec2(cos(h2 * 40.0 + BREAK * t * 4.0), sin(h2 * 40.0 + BREAK * t * 4.0)), mess * step(0.3, h)) + 0.001);
    float edge = smoothstep(1.0, 0.86, length(at)) * step(0.1, abs(at.y) + step(0.55, abs(at.x)));
    float len = 0.042 * (0.7 + 0.5 * h);
    vec2 d = seg(q, at - dir * len, at + dir * len);
    float near = clamp(force * 0.12, 0.0, 1.0);
    float pull = smoothstep(0.35, -0.35, at.x);
    vec3 c = mix(mix(uColorA, uColorB, 0.2 + 0.7 * (1.0 - pull)), vec3(1.0), 0.35 * near * d.y);
    float wave = STREAM * pow(0.5 + 0.5 * sin(length(at) * 11.0 - t * 6.0), 3.0);
    c = mix(c, vec3(1.0), 0.45 * wave);
    o = lay(o, c, fill(d.x - 0.0095 - 0.004 * near) * edge * (0.55 + 0.45 * near) * (1.0 - 0.25 * j * WAIT));
  }
  // the bar itself
  float bar = box(q, vec2(0.42, 0.105), 0.03);
  o = lay(o, uColorB, exp(-max(bar, 0.0) * 9.0) * (0.12 + 0.3 * ENERGY) * (1.0 - DULL));
  float up = (q.y / 0.105);
  vec3 c = q.x < 0.0 ? uColorA : mix(uColorB, uColorA, 0.12);
  c *= 0.78 + 0.32 * up;
  c = mix(c, vec3(1.0), smoothstep(0.35, 0.6, up) * smoothstep(0.85, 0.6, up) * 0.4 * (1.0 - DULL));
  c = mix(c, mix(uColorA, uColorB, 0.62) * (0.8 + 0.3 * up), step(0.33, abs(q.x)));
  o = lay(o, c, fill(bar));
  float poles = exp(-length(vec2(abs(q.x) - 0.42, q.y)) * 9.0);
  o = lay(o, mix(uColorB, vec3(1.0), 0.4), poles * TOOL * smoothstep(0.4, 0.0, fract(beat)) * 0.9);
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
    a: [0.373, 0.392, 0.58],
    b: [0.761, 0.792, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.831, 0.184, 0.345],
    b: [0.659, 0.753, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.435, 0.8],
    b: [0.455, 0.969, 0.863],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.816, 0.259, 0.047],
    b: [1, 0.816, 0.353],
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
 * Magnet: iron filings that line up along a magnetic field.
 * They snap to a new pattern for each tool call and scatter on error.
 */
export class OrbuxMagnet extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:linear-gradient(90deg,transparent 28%,var(--orbux-color,#e03a4a) 28% 50%,var(--orbux-color-2,#9fc4ff) 50% 72%,transparent 72%) center/100% 18% no-repeat,repeating-radial-gradient(ellipse 60% 90%,transparent 0 6%,var(--orbux-color,#e03a4a) 7% 8%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-magnet')) {
  customElements.define('orbux-magnet', OrbuxMagnet);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-magnet': OrbuxMagnet;
  }
}
