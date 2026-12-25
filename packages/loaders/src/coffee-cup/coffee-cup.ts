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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  vec3 china = mix(uColorB, vec3(1.0), 0.62 * (1.0 - DULL));
  vec2 L = vec2(-0.55, 0.83);
  float a = atan(p.y, p.x), sun = dot(p / max(r, 0.01), L);
  // saucer
  o = lay(o, china * (0.84 + 0.1 * sun * smoothstep(0.6, 0.95, r)), fill(r - 0.965));
  o = lay(o, uColorA, line(r - 0.9, 0.011) * 0.85);
  o = lay(o, china * 0.66, smoothstep(0.045, 0.0, abs(r - 0.71)) * 0.65);
  // coffee in the saucer when it goes wrong
  float spill = r - 0.8 - 0.13 * noise(vec3(p * 3.4, 1.0)) * (0.5 + 0.5 * sin(a * 2.0 + 1.0)) - 0.04;
  o = lay(o, mix(uColorA * 0.5, uColorB, 0.12), fill(spill) * BREAK);
  // shadow, handle, then the cup
  o = lay(o, uColorA * 0.18, smoothstep(0.17, -0.06, length(p - vec2(0.06, -0.08)) - 0.6) * 0.5);
  vec2 h = p * rot(0.62);
  float grip = box(h - vec2(0.7, 0.0), vec2(0.2, 0.072), 0.06);
  o = lay(o, uColorA * 0.18, smoothstep(0.06, -0.02, box(h - vec2(0.72, -0.045), vec2(0.2, 0.08), 0.06)) * 0.45);
  o = lay(o, china * (0.86 + 1.7 * h.y), fill(grip));
  o = lay(o, china * 0.98, fill(r - 0.6));
  float wall = (r - 0.6) / 0.06;
  o = lay(o, mix(china * 0.72, vec3(1.0), clamp(0.55 + 0.45 * sun * sin(wall * 3.14159265), 0.0, 1.0)), line(r - 0.57, 0.031));
  // the inside narrows with depth, so a fuller cup shows a wider disc
  o = lay(o, china * mix(0.5, 0.86, smoothstep(0.2, 0.54, r)) * (1.0 - 0.18 * sun), fill(r - 0.54));
  float cyc = fract(t * 0.09 + 0.35);
  float full = uProgress >= 0.0 ? uProgress : 0.12 + 0.84 * smoothstep(0.0, 0.8, cyc);
  full = mix(full, 1.0, DONE);
  if (uProgress < 0.0) full = mix(full, 0.72, max(WAIT, max(DULL, BREAK)));
  float R = mix(0.2, 0.525, full);
  float slosh = 0.01 * sin(a * 3.0 + t * 4.0) * ENERGY + BREAK * 0.025 * sin(a * 4.0 - t * 9.0);
  float d = r - R - slosh;
  vec2 q = p / R;
  float k = length(q);
  vec3 brew = mix(uColorA * 0.34, mix(uColorA, uColorB, 0.28), 0.32 + 0.4 * k);
  float wet = fill(d) * smoothstep(0.0, 0.03, full);
  o = lay(o, brew, wet);
  // milk drawn round by the spoon
  float spin = (1.0 - min(k, 1.0)) * 5.0 + t * mix(0.7, 2.0, STREAM);
  vec2 g = q * rot(spin);
  float milk = noise(vec3(g * 1.7, 1.0 + t * 0.1)) * 0.65 + noise(vec3(g * 4.6, 5.0)) * 0.35;
  milk = smoothstep(0.5, 0.66, milk) * (1.0 - DONE) * mix(0.9, 0.35, WAIT);
  o = lay(o, mix(uColorB, vec3(1.0), 0.2), milk * wet * 0.85 * smoothstep(1.0, 0.8, k));
  float ring0 = fract(t * 1.2);
  o = lay(o, mix(uColorB, vec3(1.0), 0.3), line(k - ring0, 0.03) * (1.0 - ring0) * TOOL * wet);
  o = lay(o, mix(uColorA, uColorB, 0.55), smoothstep(0.1, 0.0, abs(k - 0.96)) * wet * 0.75);
  // latte art: a rosetta under a heart
  vec2 l = q / 0.82;
  float fern = abs(l.x) - 0.62 * sqrt(max(0.0, 1.0 - l.y * l.y)) * smoothstep(-1.0, -0.1, l.y);
  float layers = cos((l.y - abs(l.x) * 0.95) * 19.0);
  float art = smoothstep(0.02, -0.04, fern) * smoothstep(-0.15, 0.25, layers) * step(l.y, 0.72);
  vec2 v = (l - vec2(0.0, 0.42)) / 0.34;
  v.y -= 0.62 * sqrt(abs(v.x) + 0.001) - 0.1;
  float heart = smoothstep(0.05, -0.05, length(v) - 0.9), rim0 = smoothstep(0.14, 0.05, length(v) - 0.9);
  art = max(art * (1.0 - rim0), heart);
  art *= 1.0 - smoothstep(0.03, 0.015, abs(l.x)) * step(l.y, 0.2);
  o = lay(o, mix(uColorB, vec3(1.0), 0.45), art * DONE * wet);
  o = lay(o, vec3(1.0), smoothstep(0.035, 0.0, abs(k - 0.8)) * smoothstep(0.5, 0.95, sun) * wet * 0.4 * (1.0 - DULL));
  // spoon rests on the saucer
  vec2 s = (p - vec2(-0.6, -0.45)) * rot(-2.25);
  float spoon = min(oval(s - vec2(-0.2, 0.0), vec2(0.12, 0.072)), max(abs(s.y) - 0.016 - 0.012 * smoothstep(0.1, 0.4, s.x), abs(s.x - 0.12) - 0.28));
  o = lay(o, uColorA * 0.2, smoothstep(0.03, -0.01, spoon - 0.008) * 0.35 * fill(r - 0.96) * step(0.6, r));
  o = lay(o, mix(metal(s.y / 0.07), vec3(0.8), 0.3), fill(spoon) * fill(r - 0.955) * fill(0.605 - r));
  // steam
  vec2 w = p + vec2(0.16 * sin(p.y * 3.2 - t * 1.1), 0.0);
  float steam = noise(vec3(w.x * 5.0, w.y * 1.8 - t * 0.9, t * 0.25)) * noise(vec3(w.x * 2.6 + 4.0, w.y * 1.4 - t * 0.6, 3.0));
  o = lay(o, vec3(1.0), smoothstep(0.2, 0.55, steam) * smoothstep(0.75, 0.25, r) * 0.5 * (1.0 - 0.85 * DULL) * (0.5 + 0.5 * full) * (1.0 - 0.5 * DONE));
  o.a *= 1.0 - smoothstep(0.93, 1.0, length(uv));
  vec3 outCol = clamp(o.rgb, 0.0, 1.0);
  float alpha = o.a;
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
    a: [0.424, 0.361, 0.376],
    b: [0.894, 0.878, 0.91],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.486, 0.251, 0.094],
    b: [1, 0.886, 0.745],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.541, 0.275, 0.078],
    b: [1, 0.925, 0.784],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.58, 0.22, 0.055],
    b: [1, 0.851, 0.627],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.345, 0.376, 0.494],
    b: [0.855, 0.894, 0.965],
    move: [0.18, 0, 0, 1],
    pose: [0, 0, 0.6, 0],
  },
  done: {
    a: [0.106, 0.478, 0.298],
    b: [0.784, 0.965, 0.824],
    move: [0.3, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.549, 0.102, 0.133],
    b: [1, 0.769, 0.698],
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
 * Coffee Cup: a steaming cup seen from above.
 * With `progress` set, it fills exactly that far.
 */
export class OrbuxCoffeeCup extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,var(--orbux-color,#7a4320) 0 34%,#fff 36% 44%,transparent 45%),radial-gradient(circle,var(--orbux-color-2,#ffe4c4) 0 66%,transparent 67%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-coffee-cup')) {
  customElements.define('orbux-coffee-cup', OrbuxCoffeeCup);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-coffee-cup': OrbuxCoffeeCup;
  }
}
