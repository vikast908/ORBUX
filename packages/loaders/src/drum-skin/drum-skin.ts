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
  float a = atan(p.x, p.y);
  // shell, hoop and tension lugs
  float lug = abs(fract(a / 6.2831853 * 8.0) - 0.5) / 8.0 * 6.2831853;
  o = lay(o, metal(lug * 9.0), fill(box(vec2(lug * 0.93, r - 0.93), vec2(0.055, 0.055), 0.02)));
  o = lay(o, mix(uColorA * 0.5, uColorA, 0.5 + 0.5 * sin(a + 2.2)), fill(r - 0.93));
  o = lay(o, metal(sin(a + 2.2)), line(r - 0.86, 0.045));
  o = lay(o, uColorA * 0.25, fill(r - 0.815));
  float rate = mix(1.5, 3.4, STREAM);
  rate = mix(rate, 1.3, TOOL);
  float beat = t * rate, play = (1.0 - WAIT) * (1.0 - DONE) * (1.0 - DULL);
  // two beats overlap, so one fades as the next lands
  float wave = 0.0, flash0 = 0.0;
  vec2 slope = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    float k = floor(beat) - float(i), age = (beat - k) / rate;
    vec2 c = vec2(mod(k, 2.0) < 0.5 ? -0.17 : 0.2, 0.1 + 0.16 * (hash(vec3(k, 1.0, 1.0)) - 0.5));
    vec2 q = p - c;
    float d = length(q), front = age * 1.7;
    float env = exp(-age * 2.8) * smoothstep(front + 0.05, front - 0.15, d) * play * (1.0 + 0.7 * TOOL);
    float s = cos((d - front) * 34.0);
    wave += s * env;
    slope += q / max(d, 0.03) * s * env;
    flash0 = max(flash0, exp(-d * 11.0) * exp(-age * 9.0) * play);
  }
  float hum = 0.12 * sin(r * 20.0 - t * 2.2) * WAIT;
  float light = 0.62 + 0.09 * p.y - 0.13 * smoothstep(0.35, 0.82, r) + 0.45 * dot(slope, vec2(-0.5, 0.8)) + hum;
  light += 0.07 * (noise(vec3(p * 5.0, 1.0)) - 0.5) + 0.04 * (noise(vec3(p * 34.0, 2.0)) - 0.5);
  vec3 skin = mix(mix(uColorA, uColorB, 0.38), mix(uColorB, vec3(1.0), 0.5), clamp(light, 0.0, 1.0));
  float ring0 = line(r - 0.42, 0.012) + fill(r - 0.36) * 0.35;
  skin = mix(skin, mix(uColorA, uColorB, 0.25), clamp(ring0, 0.0, 1.0) * 0.55);
  skin = mix(skin, vec3(1.0), flash0 * 0.8);
  skin = mix(skin, mix(uColorB, vec3(1.0), 0.5), DONE * 0.4 * pow(0.5 + 0.5 * sin(r * 9.0 - t * 2.5), 4.0));
  o = lay(o, skin, fill(r - 0.8));
  float split = 0.05 * (abs(fract(p.x * 4.0) - 0.5) * 4.0 - 1.0) - 0.05;
  float rip = abs(p.y - split) - 0.075 * smoothstep(0.62, 0.0, abs(p.x));
  o = lay(o, uColorA * 0.12, fill(max(rip, abs(p.x) - 0.6)) * BREAK);
  o = lay(o, mix(uColorB, vec3(1.0), 0.5), line(max(rip, abs(p.x) - 0.6), 0.01) * BREAK);
  // the sticks
  for (int i = 0; i < 2; i++) {
    float s = float(i) * 2.0 - 1.0;
    float mine = floor(beat) + (abs(mod(floor(beat), 2.0) - float(i)) < 0.5 ? 0.0 : 1.0);
    float to = mine - beat;
    // up between beats, down exactly on the beat
    float since = mod(beat - float(i), 2.0);
    float lift = sin(clamp(since / 2.0, 0.0, 1.0) * 3.14159265);
    lift = mix(1.0, lift, play);
    float hk = floor((beat - float(i)) / 2.0) * 2.0 + float(i) + (since > 1.0 ? 2.0 : 0.0);
    vec2 tip = vec2(i == 0 ? -0.17 : 0.2, 0.1 + 0.16 * (hash(vec3(hk, 1.0, 1.0)) - 0.5));
    vec2 rest = vec2(s * 0.2, -0.12);
    tip = mix(rest, tip, play) + lift * vec2(s * 0.05, -0.07);
    vec2 end = tip + vec2(s * 0.43, -0.6) * (1.0 + 0.08 * lift);
    vec2 sh = p - vec2(0.05, -0.07) * lift;
    float sd = min(seg(sh, tip, end).x - 0.026, length(sh - tip) - 0.045);
    o = lay(o, uColorA * 0.2, smoothstep(0.03 + 0.04 * lift, -0.02, sd) * 0.4 * fill(r - 0.93));
    vec2 l = seg(p, tip, end);
    float side = dot(p - tip, normalize(vec2(0.6, s * 0.43)));
    vec3 wood = mix(uColorA * 0.55, mix(uColorB, vec3(1.0), 0.25), smoothstep(-0.03, 0.03, side * s));
    o = lay(o, wood, fill(l.x - 0.02 - 0.012 * l.y));
    o = ball(o, p - tip, 0.05, uColorA * 0.6, mix(uColorB, vec3(1.0), 0.4));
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
    a: [0.392, 0.416, 0.58],
    b: [0.847, 0.863, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.541, 0.235, 0.769],
    b: [1, 0.863, 0.957],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.753, 0.188, 0.173],
    b: [1, 0.886, 0.753],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.337, 0.047],
    b: [1, 0.902, 0.659],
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
 * Drum Skin: a drum seen from above, played by two sticks.
 * Each beat ripples across the skin, which splits on error.
 */
export class OrbuxDrumSkin extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-radial-gradient(circle at 42% 46%,var(--orbux-color-2,#ffe9d0) 0 7%,#fff 9% 12%);border:7px solid var(--orbux-color,#c23a2a);border-radius:50%;box-sizing:border-box;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-drum-skin')) {
  customElements.define('orbux-drum-skin', OrbuxDrumSkin);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-drum-skin': OrbuxDrumSkin;
  }
}
