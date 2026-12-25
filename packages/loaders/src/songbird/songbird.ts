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

// A stand-in for a voice: loud and uneven while speaking, near silent otherwise.
float voice(float t) {
  float say = 0.35 + 0.65 * noise(vec3(t * 2.6, 1.0, 1.0)) * (0.55 + 0.45 * sin(t * 9.0));
  float v = 0.42 * ENERGY * say;
  v = mix(v, say, STREAM);
  v = mix(v, exp(-fract(t * 1.6) * 3.0), TOOL);
  v = mix(v, 0.1 + 0.06 * sin(t * 1.8), WAIT);
  return mix(v, 0.12, DONE) * (1.0 - DULL);
}
float melt(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float v = voice(t) * (1.0 - WAIT);
  float hop = 0.02 * abs(sin(t * 5.0)) * (STREAM + TOOL);
  float breath = 0.012 * sin(t * 2.2);
  vec2 q = p - vec2(-0.02, hop);
  // branch, with two leaves
  float by = -0.7 + 0.05 * sin(p.x * 3.0 + 1.0);
  float branch = max(abs(p.y - by) - 0.038 - 0.012 * p.x, abs(p.x) - 0.7);
  o = lay(o, mix(uColorA * 0.3, mix(uColorA, vec3(0.62, 0.45, 0.3), 0.55 * (1.0 - DULL)), smoothstep(-0.05, 0.04, p.y - by)), fill(branch));
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec2 l = (p - vec2(0.44 + 0.13 * k - 0.95 * step(1.5, k), by + 0.02)) * rot(-0.9 - 0.5 * k + 0.08 * sin(t * 1.3 + k));
    float leaf = max(abs(l.y) - 0.055 * sin(clamp(l.x / 0.24, 0.0, 1.0) * 3.14159265), abs(l.x - 0.12) - 0.12);
    o = lay(o, mix(uColorA, uColorB, 0.4 + 0.3 * step(0.0, l.y)), fill(leaf));
  }
  // tail
  vec2 tl = (q - vec2(-0.36, -0.28)) * rot(-0.72 - 0.08 * sin(t * 3.0) * ENERGY);
  float tail = box(tl + vec2(0.2, 0.0), vec2(0.27, 0.06 - 0.09 * (tl.x + 0.1) * 0.35), 0.035);
  o = lay(o, mix(uColorA * 0.42, uColorA * 0.8, step(0.0, tl.y)), fill(tail));
  // legs
  float legs = min(seg(p, vec2(-0.05, -0.45), vec2(-0.03, -0.67)).x, seg(p, vec2(0.11, -0.45), vec2(0.12, -0.67)).x) - 0.015;
  o = lay(o, uColorA * 0.35, fill(legs));
  float tilt = 0.36 * WAIT * smoothstep(-0.3, 0.3, sin(t * 0.9)) + 0.1 * sin(t * 1.7) * (1.0 - STREAM) - 0.24 * STREAM + 0.22 * DULL;
  vec2 neck = vec2(0.17, 0.2);
  vec2 hd = (q - neck - vec2(0.03, 0.1)) * rot(tilt);
  float ruff = BREAK * 0.045 * (noise(vec3(atan(q.y, q.x) * 9.0, t * 6.0, 1.0)) - 0.2);
  vec2 bq = (q - vec2(-0.05, -0.17)) * rot(-0.42);
  float bodyd = oval(bq, vec2(0.45, 0.345 + breath));
  float headd = length(hd) - 0.265;
  // beak behind the face; it opens with the voice
  float gape = 0.05 + 0.42 * v;
  vec2 bk = hd - vec2(0.235, 0.0);
  vec2 up = bk * rot(-gape * 0.7), dn = bk * rot(gape);
  float upper = max(abs(up.y - 0.01) - 0.062 * (1.0 - up.x / 0.21), -up.x - 0.05), lower = max(abs(dn.y + 0.012) - 0.045 * (1.0 - dn.x / 0.17), -dn.x - 0.05);
  vec3 horn = mix(vec3(1.0, 0.64, 0.12), mix(uColorA, uColorB, 0.5), max(DULL, 0.25));
  o = lay(o, horn * 0.72, fill(lower));
  o = lay(o, horn, fill(upper));
  for (int i = 0; i < 3; i++) {
    vec2 c = (hd - vec2(-0.09 + 0.02 * float(i), 0.22)) * rot(-2.1 + 0.32 * float(i) - 0.25 * v);
    float tuft = max(abs(c.y) - 0.035 * sin(clamp(c.x / 0.17, 0.0, 1.0) * 2.8), abs(c.x - 0.085) - 0.085);
    o = lay(o, uColorA * (0.6 + 0.12 * float(i)), fill(tuft));
  }
  float d = melt(bodyd, headd, 0.16) - ruff;
  // back colour above, pale breast below
  float breast = smoothstep(0.03, -0.05, oval((q - vec2(0.13, -0.22)) * rot(-0.55), vec2(0.36, 0.25)));
  float light = clamp(0.62 + 0.55 * dot(q - vec2(-0.02, -0.05), vec2(-0.35, 0.9)), 0.0, 1.0);
  float down = noise(vec3(q * vec2(17.0, 24.0), 1.0));
  vec3 back = mix(uColorA * 0.55, mix(uColorA, uColorB, 0.22), light) * (0.9 + 0.2 * down);
  vec3 pale = mix(uColorB, vec3(1.0), 0.3) * (0.72 + 0.32 * light) * (0.94 + 0.1 * down);
  vec3 coat = mix(back, pale, breast);
  coat = mix(coat, uColorA * 0.4, smoothstep(-0.05, 0.0, d) * 0.35);
  o = lay(o, coat, fill(d));
  // cheek and eye
  o = lay(o, mix(uColorB, vec3(1.0, 0.55, 0.5), 0.35 * (1.0 - DULL)), smoothstep(0.085, 0.03, length(hd - vec2(0.115, -0.075))) * 0.8);
  vec2 e = hd - vec2(0.085, 0.055);
  float blink = step(0.965, fract(t * 0.29)) + DULL + DONE;
  float eye = length(e) - 0.052;
  if (blink < 0.5) {
    o = lay(o, vec3(1.0), fill(eye - 0.016) * 0.92);
    o = lay(o, uColorA * 0.12, fill(eye));
    o = lay(o, vec3(1.0), fill(length(e - vec2(0.018, 0.02)) - 0.017));
  } else o = lay(o, uColorA * 0.15, fill(max(abs(length(e - vec2(0.0, -0.018)) - 0.05) - 0.012, -e.y - 0.01)));
  // folded wing with three rows of feathers
  float flap = 0.16 * sin(t * 13.0) * (TOOL * 0.7 + BREAK) + 0.05 * v;
  vec2 w = (q - vec2(-0.1, -0.12)) * rot(-0.5 - flap);
  float wing = max(oval(w, vec2(0.32, 0.18)), oval(w - vec2(-0.05, 0.05), vec2(0.36, 0.2)));
  o = lay(o, uColorA * 0.2, smoothstep(0.05, -0.01, wing) * 0.4 * fill(d));
  o = lay(o, mix(uColorA * 0.5, uColorA * 0.95, smoothstep(-0.15, 0.15, w.y)), fill(wing));
  float quill = abs(fract((w.y + 0.12 * w.x) / 0.075) - 0.5) * 0.075;
  o = lay(o, mix(uColorA, uColorB, 0.55), fill(quill - 0.008) * fill(wing + 0.025) * step(w.x, 0.12) * 0.8);
  // song: arcs and notes leaving the beak
  vec2 m = p - vec2(0.5, 0.33);
  for (int i = 0; i < 3; i++) {
    float k = float(i), go = fract(t * 0.75 + k / 3.0);
    float arc0 = line(length(m) - 0.08 - 0.33 * go, 0.012) * smoothstep(0.62, 0.35, abs(atan(m.y, m.x) - 0.25));
    o = lay(o, mix(uColorA, uColorB, 0.55), arc0 * sin(go * 3.14159265) * clamp(STREAM + TOOL * 0.8 + 0.4 * v, 0.0, 1.0) * (1.0 - DULL));
    vec2 n = p - vec2(0.36 - 0.15 * k + 0.05 * sin(go * 6.0 + k), 0.55 + 0.3 * go);
    float note = min(oval(n * rot(-0.4), vec2(0.036, 0.027)), seg(n, vec2(0.03, 0.0), vec2(0.03, 0.12)).x - 0.008);
    note = min(note, seg(n, vec2(0.03, 0.12), vec2(0.075, 0.085)).x - 0.01);
    o = lay(o, mix(uColorA, uColorB, 0.45), fill(note) * sin(go * 3.14159265) * STREAM);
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
    a: [0.353, 0.416, 0.612],
    b: [0.894, 0.863, 0.894],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.455, 0.251, 0.8],
    b: [1, 0.816, 0.682],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.059, 0.447, 0.8],
    b: [1, 0.851, 0.627],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.278, 0.059],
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
 * Songbird: a small bird on a branch that sings while speaking.
 * It tilts its head to listen and ruffles its feathers on error.
 */
export class OrbuxSongbird extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 60% 34%,var(--orbux-color,#2a7ad8) 0 19%,transparent 20%),radial-gradient(ellipse at 46% 58%,var(--orbux-color-2,#ffd9a0) 0 24%,var(--orbux-color,#2a7ad8) 25% 32%,transparent 33%),linear-gradient(transparent 82%,#7a5a3a 83% 87%,transparent 88%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-songbird')) {
  customElements.define('orbux-songbird', OrbuxSongbird);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-songbird': OrbuxSongbird;
  }
}
