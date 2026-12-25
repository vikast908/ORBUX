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

// Close enough to an ellipse's distance for soft edges.
float oval(vec2 p, vec2 b) {
  p += 0.00001;
  float k = length(p / b);
  return k * (k - 1.0) / length(p / (b * b));
}

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
}

float ear(vec2 p, float s, float lean) {
  p = (p - vec2(s * 0.165, 0.17)) * rot(s * (0.3 + lean));
  return max(abs(p.x) * 0.88 + p.y * 0.48 - 0.088, -p.y - 0.08);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float awake = max(max(STREAM, TOOL), max(BREAK, smoothstep(0.4, 0.5, ENERGY))) * (1.0 - WAIT) * (1.0 - DONE) * (1.0 - DULL);
  float breath = sin(t * 2.4) * 0.5 + 0.5;
  // cushion
  vec2 cq = p - vec2(0.0, -0.63);
  float pad = oval(cq, vec2(0.85, 0.215));
  float stitch = 0.5 + 0.5 * cos(cq.x * 17.0);
  o = lay(o, mix(uColorA * 0.34, mix(uColorA, uColorB, 0.3), smoothstep(-0.2, 0.17, cq.y) * (0.75 + 0.25 * stitch)), fill(pad));
  o = lay(o, mix(uColorB, vec3(1.0), 0.15), line(oval(cq - vec2(0.0, 0.02), vec2(0.79, 0.165)), 0.009) * 0.7);
  o = lay(o, uColorA * 0.15, smoothstep(0.09, -0.03, oval(p - vec2(0.02, -0.55), vec2(0.7, 0.12))) * 0.55 * fill(pad));
  float fluff = BREAK * 0.06 * noise(vec3(atan(p.y + 0.15, p.x) * 11.0, 1.0, floor(t * 7.0) * 0.1));
  float hair = 0.012 * (noise(vec3(p * 26.0, 1.0)) - 0.5);
  // body: one round back
  vec2 b = p - vec2(0.09, -0.17);
  vec2 size = vec2(0.63, 0.42 + 0.022 * breath + 0.05 * BREAK);
  float body = oval(b, size) - fluff + hair;
  vec2 u = b / size;
  float light = clamp(0.5 + 0.55 * u.y - 0.18 * u.x, 0.0, 1.0);
  vec3 fur = mix(uColorA * 0.5, mix(uColorA, uColorB, 0.36), light);
  float bend = u.x * 14.0 + 1.6 * u.y * u.x + 0.35 * noise(vec3(p * 4.0, 2.0));
  float stripe = smoothstep(0.5, 0.86, cos(bend)) * smoothstep(-0.25, 0.65, u.y);
  fur = mix(fur, uColorA * 0.42, stripe * 0.72);
  vec2 lay0 = p * rot(0.5 + 0.7 * u.x);
  fur *= 0.94 + 0.12 * noise(vec3(lay0.x * 95.0, lay0.y * 11.0 + 3.0 * noise(vec3(p * 9.0, 5.0)), 3.0));
  o = lay(o, fur, fill(body));
  o = lay(o, mix(uColorB, vec3(1.0), 0.2), smoothstep(0.035, 0.0, abs(body + 0.02)) * smoothstep(0.35, 1.0, u.y) * 0.55 * fill(body));
  // haunch
  vec2 hq = (p - vec2(0.42, -0.33)) * rot(0.25);
  float haunch = oval(hq, vec2(0.27, 0.235));
  o = lay(o, uColorA * 0.3, smoothstep(0.05, 0.0, abs(haunch)) * step(-0.12, hq.y) * fill(body + 0.02) * 0.45);
  // tail curls round the front
  float flick = 0.16 * sin(t * 6.0) * TOOL + 0.06 * sin(t * 1.4) * (1.0 - WAIT);
  float tw = 0.078 + 0.035 * BREAK, td = 9.0, along = 0.0;
  vec2 last = vec2(0.66, -0.32);
  for (int i = 1; i < 11; i++) {
    float k = float(i) / 10.0;
    vec2 at = vec2(0.66 - 1.0 * k + 0.07 * sin(k * 3.1), -0.32 - 0.265 * sin(min(k * 1.75, 1.5708)) + 0.03 * k);
    at.y += (0.1 + flick * 1.6) * smoothstep(0.62, 1.0, k) * (0.35 + TOOL + 0.5 * ENERGY);
    vec2 s = seg(p, last, at);
    float d = s.x - tw * (0.72 + 0.4 * sin(k * 2.6));
    if (d < td) { td = d; along = k - 0.1 + 0.1 * s.y; }
    last = at;
  }
  td -= fluff * 0.8 - hair;
  o = lay(o, uColorA * 0.2, smoothstep(0.06, -0.01, td) * 0.5 * fill(min(body, pad)));
  vec3 tc = mix(uColorA * 0.62, mix(uColorA, uColorB, 0.42), smoothstep(-0.07, 0.03, -td * 0.5 + (p.y + 0.55) * 0.6));
  tc = mix(tc, uColorA * 0.42, smoothstep(0.35, 0.8, cos(along * 46.0)) * 0.72);
  tc = mix(tc, mix(uColorB, vec3(1.0), 0.35), smoothstep(0.84, 0.88, along));
  o = lay(o, tc, fill(td));
  // head
  vec2 hc = vec2(-0.4, -0.22 + 0.1 * awake + 0.008 * breath);
  vec2 h = (p - hc) * rot(mix(0.2, -0.04 + 0.1 * sin(t * 1.3) * (1.0 - BREAK), awake)) / 1.08;
  float lean = 0.12 * sin(t * 9.0) * step(0.9, fract(t * 0.23)) + 0.5 * BREAK - 0.12 * awake;
  float head = oval(h, vec2(0.275, 0.225)) - fluff * 0.6 + hair;
  float e0 = ear(h, -1.0, lean), e1 = ear(h, 1.0, lean), ears = min(e0, e1);
  o = lay(o, uColorA * 0.18, smoothstep(0.09, -0.02, min(head, ears) - 0.01) * 0.45 * fill(min(body, min(td, pad))));
  o = lay(o, uColorA * 0.78, fill(ears));
  o = lay(o, mix(uColorB, vec3(1.0, 0.6, 0.6), 0.45 * (1.0 - DULL)), fill(ears + 0.033));
  float hl = clamp(0.55 + 2.0 * h.y - 0.5 * h.x, 0.0, 1.0);
  vec3 face = mix(uColorA * 0.72, mix(uColorA, uColorB, 0.42), hl);
  float brow = smoothstep(0.4, 0.8, cos(h.x * 52.0)) * smoothstep(0.08, 0.13, h.y) * step(abs(h.x), 0.16);
  brow = max(brow, smoothstep(0.4, 0.8, cos(h.y * 60.0 + abs(h.x) * 14.0)) * smoothstep(0.18, 0.21, abs(h.x)) * step(abs(h.y + 0.01), 0.085));
  face = mix(face, uColorA * 0.42, brow * 0.7);
  float muzzle = min(oval(vec2(abs(h.x) - 0.052, h.y + 0.085), vec2(0.08, 0.06)), oval(h + vec2(0.0, 0.14), vec2(0.075, 0.055)));
  face = mix(face, mix(uColorB, vec3(1.0), 0.5 * (1.0 - DULL)), smoothstep(0.02, -0.02, muzzle));
  o = lay(o, face, fill(head));
  vec3 dark = uColorA * 0.12;
  // eyes: soft arcs asleep, round and shining awake
  vec2 e = vec2(abs(h.x) - 0.115, h.y - 0.018);
  float lid = awake * (1.0 - step(0.965, fract(t * 0.31)));
  float open = oval(e, vec2(0.05, 0.004 + 0.05 * lid));
  o = lay(o, mix(mix(uColorB, vec3(1.0), 0.35), vec3(0.75, 1.0, 0.5), 0.35), fill(open) * step(0.2, lid));
  o = lay(o, dark, line(open, 0.006) * step(0.2, lid));
  o = lay(o, dark, fill(max(oval(e, vec2(0.016 + 0.016 * BREAK, 0.042)), open)) * step(0.2, lid));
  o = lay(o, vec3(1.0), fill(length(e - vec2(0.012, 0.018)) - 0.009) * step(0.5, lid));
  float smile = DONE * 2.0 - 1.0;
  float shut0 = max(abs(length(e - vec2(0.0, -0.035 * smile)) - 0.05) - 0.0085, -(e.y + 0.03 * smile) * smile + 0.004);
  o = lay(o, dark, fill(shut0) * (1.0 - step(0.2, lid)));
  vec2 n = h + vec2(0.0, 0.052);
  o = lay(o, mix(uColorA, vec3(1.0, 0.45, 0.5), 0.6 * (1.0 - DULL)), fill(max(abs(n.x) * 0.8 - n.y * 0.6 - 0.018, n.y - 0.014)));
  float mouth = max(abs(length(vec2(abs(h.x) - 0.026, h.y + 0.082)) - 0.026) - 0.006, h.y + 0.082);
  o = lay(o, dark, fill(mouth) * 0.85);
  o = lay(o, dark, fill(oval(h + vec2(0.0, 0.115), vec2(0.03, 0.028))) * BREAK);
  float wx = abs(h.x) - 0.1, wh = min(abs(h.y + 0.075 - 0.09 * wx), abs(h.y + 0.1 + 0.12 * wx));
  o = lay(o, mix(uColorB, vec3(1.0), 0.5), fill(max(wh - 0.0035, max(-wx, wx - 0.22))) * 0.8);
  // tucked paw
  float paw = oval(p - vec2(-0.27, -0.5), vec2(0.13, 0.07));
  o = lay(o, uColorA * 0.25, line(paw, 0.008) * 0.6);
  o = lay(o, mix(uColorB, vec3(1.0), 0.35 * (1.0 - DULL)) * (0.8 + 1.8 * (p.y + 0.5)), fill(paw));
  // z's drift up in sleep, hearts when done
  for (int i = 0; i < 3; i++) {
    float k = float(i), go = fract(t * 0.24 + k / 3.0), s = 0.045 + 0.05 * go;
    vec2 z = (p - vec2(-0.3 + 0.32 * go + 0.05 * sin(go * 7.0 + k), 0.12 + 0.62 * go)) * rot(0.2);
    float zd = min(length(vec2(max(abs(z.x) - s, 0.0), abs(z.y) - s)), seg(z, vec2(-s, -s), vec2(s, s)).x) - 0.013;
    float asleep = max(WAIT, 1.0 - smoothstep(0.2, 0.3, ENERGY)) * (1.0 - DONE) * (1.0 - DULL) * (1.0 - BREAK);
    o = lay(o, mix(uColorA, uColorB, 0.6), fill(zd) * sin(go * 3.14159265) * asleep);
    vec2 v = z / (s * 1.35);
    v.y -= 0.62 * sqrt(abs(v.x) + 0.001) - 0.15;
    o = lay(o, mix(uColorA, uColorB, 0.55), fill((length(v) - 0.85) * s) * sin(go * 3.14159265) * DONE);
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
    a: [0.486, 0.455, 0.533],
    b: [0.91, 0.875, 0.894],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.863, 0.416, 0.118],
    b: [1, 0.878, 0.706],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.847, 0.455, 0.11],
    b: [1, 0.902, 0.737],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.784, 0.314, 0.059],
    b: [1, 0.851, 0.627],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.427, 0.463, 0.596],
    b: [0.847, 0.878, 0.957],
    move: [0.18, 0, 0, 1],
    pose: [0, 0, 0.6, 0],
  },
  done: {
    a: [0.133, 0.537, 0.353],
    b: [0.753, 0.941, 0.8],
    move: [0.3, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.722, 0.141, 0.22],
    b: [1, 0.722, 0.643],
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
 * Sleeping Cat: a cat curled up on a cushion.
 * It wakes when work starts, puffs up on error, and purrs when done.
 */
export class OrbuxSleepingCat extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(ellipse 36% 27% at 54% 58%,var(--orbux-color,#e07a2a) 0 98%,transparent),radial-gradient(circle at 30% 60%,var(--orbux-color-2,#ffdcb0) 0 15%,transparent 16%),radial-gradient(ellipse 46% 12% at 50% 84%,var(--orbux-color-2,#ffdcb0) 0 98%,transparent);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 0.7;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-sleeping-cat')) {
  customElements.define('orbux-sleeping-cat', OrbuxSleepingCat);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-sleeping-cat': OrbuxSleepingCat;
  }
}
