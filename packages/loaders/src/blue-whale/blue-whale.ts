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

// A clear shell in front of everything: a tinted rim and one window reflection.
vec4 glass(vec4 o, vec2 p, float px) {
  float r = length(p), body = smoothstep(1.0 + px, 1.0 - px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.45 * p.y), (pow(1.0 - z, 2.6) * 0.75 + 0.04) * body);
  vec2 k = (p - vec2(-0.45, 0.53)) * rot(-0.72);
  float shine = smoothstep(0.22, 0.14, abs(k.x)) * smoothstep(0.09, 0.04, abs(k.y + k.x * k.x * 1.1));
  return lay(o, vec3(1.0), shine * 0.5 * body * (1.0 - 0.6 * DULL));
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
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = fill(r - 0.98), v = voice(t);
  vec3 sea = mix(uColorA * 0.16, mix(uColorA, uColorB, 0.42), smoothstep(-0.8, 1.05, p.y));
  o = lay(o, sea, body);
  // light falling from the surface
  float lean = p.x + 0.35 * p.y;
  float ray = noise(vec3(lean * 4.5, t * 0.22, 1.0)) * noise(vec3(lean * 10.0, t * 0.35, 4.0));
  o = lay(o, mix(uColorB, vec3(1.0), 0.3), smoothstep(0.16, 0.6, ray) * smoothstep(-0.75, 0.95, p.y) * (0.5 + 0.45 * DONE) * (1.0 - 0.6 * DULL) * body);
  vec2 q = p - vec2(0.02 + 0.03 * sin(t * 0.4), 0.05 * sin(t * 0.7) - 0.02);
  q *= rot(0.12 * sin(t * 0.5) + BREAK * 0.25 * sin(t * 5.0) - 0.16) / 1.16;
  // song travels out from the head
  vec2 m = q - vec2(0.46, 0.02);
  float reach = length(m);
  float rings = pow(0.5 + 0.5 * sin(reach * 22.0 - t * 5.5 + BREAK * 5.0 * noise(vec3(p * 7.0, t * 3.0))), 5.0);
  float loud = max(max(STREAM, TOOL * smoothstep(0.35, 0.0, abs(reach - fract(t * 0.8) * 1.6))), max(BREAK * 0.8, 0.3 * ENERGY));
  o = lay(o, mix(uColorB, vec3(1.0), 0.2), rings * exp(-reach * 1.25) * loud * 0.95 * body);
  // the body bends as the tail beats
  float beat = sin(t * 2.0 + 1.0) * (0.35 + 0.65 * ENERGY + BREAK * 0.5);
  float u = (q.x + 0.66) / 1.3;
  float bend = 0.13 * beat * pow(max(1.0 - u, 0.0), 2.4) + 0.05 * sin(u * 3.0);
  float y = q.y - bend;
  float c0 = clamp(u, 0.0, 1.0);
  float top = 0.265 * pow(c0, 0.85) * sqrt(max(0.0, 1.0 - pow(c0, 7.0))) + 0.016;
  float low = 0.32 * pow(c0, 1.15) * sqrt(max(0.0, 1.0 - pow(c0, 5.0))) + 0.016;
  float d = max(y > 0.0 ? y - top : -y - low, max(-u, u - 1.0) * 1.3) * 0.85;
  // flukes
  float fy = 0.13 * beat;
  vec2 f = q - vec2(-0.63, fy);
  f *= rot(-0.5 * beat);
  vec2 g = vec2(-f.x, abs(f.y));
  float fl = oval((g - vec2(0.1, 0.1)) * rot(-0.85), vec2(0.17, 0.052));
  vec3 skin = mix(uColorA * 0.72, mix(uColorA, uColorB, 0.62), 0.45);
  o = lay(o, skin * (f.y > 0.0 ? 1.1 : 0.75), fill(fl) * body);
  float dorsal = max(abs((q.x + 0.2) + 0.5 * (y - top)) - 0.05 + 0.6 * max(y - top, 0.0), y - top - 0.075);
  o = lay(o, skin * 0.85, fill(max(dorsal, -(y - top + 0.03))) * body);
  float l = smoothstep(-0.9, 1.0, y / max(y > 0.0 ? top : low, 0.01));
  vec3 hide = mix(uColorA * 0.42, mix(uColorA, uColorB, 0.72), l);
  float spots = noise(vec3(q * 24.0, 2.0));
  hide = mix(hide, mix(uColorB, vec3(1.0), 0.2), smoothstep(0.64, 0.8, spots) * 0.4 * smoothstep(-0.2, 0.6, l));
  float jaw = -0.02 - 0.12 * smoothstep(0.32, 0.92, u) + 0.09 * smoothstep(0.82, 1.0, u);
  float belly = smoothstep(jaw + 0.012, jaw - 0.012, y) * smoothstep(0.34, 0.5, u);
  float pleat = 0.5 + 0.5 * cos((y - jaw) * 150.0);
  hide = mix(hide, mix(uColorB, vec3(1.0), 0.45) * (0.62 + 0.3 * smoothstep(-0.28, -0.05, y)) * (0.8 + 0.2 * pleat), belly);
  o = lay(o, hide, fill(d) * body);
  o = lay(o, uColorA * 0.22, line(y - jaw, 0.007) * step(0.5, u) * fill(d) * body);
  o = lay(o, mix(uColorB, vec3(1.0), 0.4), line(d, 0.012) * step(0.0, y) * fill(d) * 0.6 * body);
  vec2 e = vec2(q.x - 0.34, y + 0.035);
  float shut = max(DULL, step(0.96, fract(t * 0.21)));
  o = lay(o, mix(uColorB, vec3(1.0), 0.5), fill(length(e) - 0.032) * (1.0 - shut) * body);
  o = lay(o, uColorA * 0.1, fill(length(e * vec2(1.0, 1.0 + 6.0 * shut)) - 0.022) * body);
  // near fin
  vec2 n = (q - vec2(0.14, -0.17 + bend)) * rot(0.95 + 0.25 * sin(t * 1.4));
  float fin = oval(n - vec2(-0.13, 0.0), vec2(0.19, 0.05));
  o = lay(o, mix(uColorA * 0.5, mix(uColorA, uColorB, 0.55), smoothstep(-0.05, 0.05, n.y)), fill(fin) * body);
  for (int i = 0; i < 9; i++) {
    float k = float(i), h = hash(vec3(k, 1.0, 4.0)), go = fract(t * (0.09 + 0.07 * h) + h * 5.0);
    vec2 c = vec2((h - 0.5) * 1.3 + 0.03 * sin(t * 2.0 + k), -0.9 + 1.8 * go);
    float b = length(p - c) - 0.012 - 0.018 * fract(h * 7.0);
    o = lay(o, mix(uColorB, vec3(1.0), 0.5), (line(b, 0.005) + fill(b) * 0.25) * body * 0.85);
  }
  o = glass(o, p, px);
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
    a: [0.29, 0.392, 0.573],
    b: [0.737, 0.816, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.227, 0.298, 0.769],
    b: [0.698, 0.769, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.039, 0.384, 0.706],
    b: [0.573, 0.894, 1],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.58, 0.314, 0.165],
    b: [1, 0.863, 0.643],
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
 * Blue Whale: a whale in deep water sending out slow rings of song.
 * It drifts while it listens and rests in soft light when done.
 */
export class OrbuxBlueWhale extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(ellipse 34% 14% at 50% 54%,var(--orbux-color-2,#a8d4ff) 0 98%,transparent),linear-gradient(var(--orbux-color,#1f66b8),#04142c);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-blue-whale')) {
  customElements.define('orbux-blue-whale', OrbuxBlueWhale);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-blue-whale': OrbuxBlueWhale;
  }
}
