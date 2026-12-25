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

// Polished metal: x runs from -1 to 1 across a rounded surface.
vec3 metal(float x) {
  float s = 0.5 + 0.5 * cos((x + 0.38) * 3.3);
  vec3 c = mix(uColorA * 0.38, mix(uColorA, uColorB, 0.85), s * s);
  return mix(c, vec3(1.0), smoothstep(0.9, 1.0, s) * 0.45 * (1.0 - DULL));
}

// A small sphere lit from the top left.
vec4 ball(vec4 o, vec2 q, float rad, vec3 dark, vec3 light) {
  float d = length(q) / rad, z = sqrt(max(0.0, 1.0 - d * d));
  float l = clamp(dot(vec3(q / rad, z), vec3(-0.46, 0.62, 0.63)), 0.0, 1.0);
  vec3 c = mix(dark, light, l) + pow(l, 18.0) * 0.5 * (1.0 - 0.7 * DULL);
  return lay(o, c, fill(length(q) - rad));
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
  vec2 mid = vec2(0.0, 0.14);
  float R = 0.36, L = 0.62, turn = t * 0.75 * (1.0 - DONE) * (1.0 - 0.75 * WAIT);
  // base plate and drum posts
  float base = box(p + vec2(0.0, 0.62), vec2(0.72, 0.1), 0.04);
  o = lay(o, metal((p.y + 0.62) / 0.1 * 0.8 + 0.2), fill(base));
  o = lay(o, mix(uColorA * 0.45, uColorB, 0.25), fill(box(vec2(abs(p.x) - 0.68, p.y + 0.18), vec2(0.035, 0.38), 0.02)));
  // crank
  float ca = -t * 1.5 * (1.0 - DONE) * (1.0 - WAIT);
  vec2 knob = vec2(0.76, mid.y) + vec2(0.05, sin(ca) * 0.24);
  o = lay(o, mix(uColorA, uColorB, 0.55), fill(seg(p, vec2(0.76, mid.y), knob).x - 0.022));
  o = ball(o, p - knob, 0.058, uColorA * 0.6, uColorB);
  // the drum
  vec2 q = p - mid;
  float drum = box(q, vec2(L, R), 0.02);
  float s = clamp(q.y / R, -1.0, 1.0), phi = asin(s);
  float shine = pow(max(cos(phi - 0.7), 0.0), 3.0);
  vec3 brass = mix(uColorA * 0.42, mix(uColorA, uColorB, 0.8), 0.15 + 0.85 * shine);
  brass = mix(brass, vec3(1.0), pow(max(cos(phi - 0.75), 0.0), 40.0) * 0.5 * (1.0 - DULL));
  o = lay(o, brass * (0.95 + 0.07 * sin(q.x * 160.0)), fill(drum));
  float lanes = 13.0, lw = 2.0 * L / lanes, step0 = 0.4188790;
  float lane = floor((q.x + L) / lw), lx = (fract((q.x + L) / lw) - 0.5) * lw;
  o = lay(o, uColorA * 0.35, line(lx - lw * 0.5, 0.003) * fill(drum) * 0.5);
  // pins on the near side; the drum turns down toward the comb
  float slot = (phi + turn) / step0;
  for (int i = 0; i < 2; i++) {
    float id = floor(slot) + float(i);
    float on = step(0.58, hash(vec3(lane, mod(id, 15.0), 6.0)));
    float a = id * step0 - turn;
    if (abs(a) > 1.5) continue;
    vec2 d = vec2(lx, q.y - sin(a) * R) / vec2(1.0, 0.35 + 0.65 * cos(a));
    o = lay(o, uColorA * 0.22, fill(length(d + vec2(-0.006, 0.012)) - 0.022) * on * 0.7 * fill(drum));
    o = lay(o, mix(uColorB, vec3(1.0), 0.55), fill(length(d) - 0.017) * on * fill(drum));
  }
  o = lay(o, mix(uColorA * 0.5, uColorB, 0.55 + 0.3 * shine), fill(box(vec2(abs(q.x) - L + 0.012, q.y), vec2(0.026, R + 0.03), 0.012)));
  // the comb: a tooth jumps when a pin leaves it
  float tipA = -0.62;
  for (int i = 0; i < 13; i++) {
    float k = float(i), x = -L + (k + 0.5) * lw;
    if (abs(p.x - x) > 0.1) continue;
    float at = (tipA + turn) / step0, id = floor(at) + 1.0, f = fract(at);
    float pluck = step(0.58, hash(vec3(k, mod(id, 15.0), 6.0))) * smoothstep(0.55, 1.0, f);
    float ring0 = step(0.58, hash(vec3(k, mod(id - 1.0, 15.0), 6.0))) * exp(-f * 4.0);
    float called = TOOL * step(abs(mod(floor(t * 2.2) * 5.0, 13.0) - k), 0.5) * exp(-fract(t * 2.2) * 2.5);
    ring0 = max(ring0 * (1.0 - TOOL) * (1.0 - WAIT) * (1.0 - DONE) * (1.0 - DULL), called);
    float bend = -0.03 * pluck * (1.0 - DONE) + 0.012 * ring0 * sin(t * 50.0) + BREAK * 0.12 * (hash(vec3(k, 5.0, 5.0)) - 0.6);
    float skew = BREAK * 0.07 * (hash(vec3(k, 8.0, 5.0)) - 0.5);
    float tip = mid.y + sin(tipA) * R + 0.03 + bend;
    float u = clamp((p.y + 0.56) / (tip + 0.56), 0.0, 1.0);
    float d = max(abs(p.x - x - skew * u) - 0.034 + 0.01 * u, max(p.y - tip, -0.56 - p.y));
    o = lay(o, uColorB, exp(-max(d, 0.0) * 22.0) * ring0 * 0.7);
    vec3 steel = mix(mix(uColorA, vec3(0.55), 0.45), mix(uColorB, vec3(1.0), 0.45), 0.25 + 0.65 * u - 0.25 * smoothstep(-0.02, 0.03, p.x - x));
    o = lay(o, mix(steel, vec3(1.0), 0.7 * ring0), fill(d));
    // the note it made floats up
    float lift = fract(t * 0.5 + hash(vec3(k, 1.0, 3.0)));
    vec2 n = p - vec2(x + 0.05 * sin(lift * 6.0 + k), 0.52 + 0.36 * lift);
    float note = min(oval(n * rot(-0.4), vec2(0.03, 0.022)), min(seg(n, vec2(0.024, 0.0), vec2(0.024, 0.1)).x - 0.006, seg(n, vec2(0.024, 0.1), vec2(0.058, 0.07)).x - 0.008));
    o = lay(o, mix(uColorA, uColorB, 0.6), fill(note) * sin(lift * 3.14159265) * step(0.55 - 0.4 * STREAM, hash(vec3(k, 9.0, 3.0))) * ENERGY * 1.4 * (1.0 - DONE) * (1.0 - BREAK) * step(abs(x), 0.5));
  }
  o = lay(o, metal((p.y + 0.55) / 0.05), fill(box(p + vec2(0.0, 0.535), vec2(L, 0.04), 0.012)));
  o = lay(o, uColorA * 0.3, fill(length(vec2(abs(p.x) - 0.4, p.y + 0.535)) - 0.018));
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
    a: [0.408, 0.424, 0.549],
    b: [0.824, 0.839, 0.91],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.69, 0.416, 0.094],
    b: [1, 0.906, 0.682],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.086, 0.502, 0.612],
    b: [0.714, 0.98, 0.933],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.753, 0.29, 0.078],
    b: [1, 0.847, 0.447],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.376, 0.471, 0.635],
    b: [0.812, 0.867, 0.957],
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
 * Music Box: a pinned drum plucking a steel comb.
 * Teeth bend on error, and the drum winds down when the work is done.
 */
export class OrbuxMusicBox extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color-2,#ffe6a8) 0 12%,transparent 14%) 0 0/16% 16%,linear-gradient(var(--orbux-color,#b87418),var(--orbux-color-2,#ffe6a8),var(--orbux-color,#b87418));clip-path:inset(22% 8% 30% 8% round 8%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-music-box')) {
  customElements.define('orbux-music-box', OrbuxMusicBox);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-music-box': OrbuxMusicBox;
  }
}
