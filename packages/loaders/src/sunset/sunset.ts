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

// A clear shell in front of everything: a tinted rim and one window reflection.
vec4 glass(vec4 o, vec2 p, float px) {
  float r = length(p), body = smoothstep(1.0 + px, 1.0 - px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.45 * p.y), (pow(1.0 - z, 2.6) * 0.75 + 0.04) * body);
  vec2 k = (p - vec2(-0.45, 0.53)) * rot(-0.72);
  float shine = smoothstep(0.22, 0.14, abs(k.x)) * smoothstep(0.09, 0.04, abs(k.y + k.x * k.x * 1.1));
  return lay(o, vec3(1.0), shine * 0.5 * body * (1.0 - 0.6 * DULL));
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = fill(r - 0.98), sea = -0.18;
  float day = uProgress >= 0.0 ? uProgress : 0.5 - 0.42 * cos(t * 0.22);
  if (uProgress < 0.0) day = mix(day, 0.55, max(WAIT, DULL));
  day = mix(day, 1.0, DONE);
  vec2 sun = vec2(-0.42 * (1.0 - day) * (1.0 - day), mix(0.62, sea - 0.02, day));
  float low = smoothstep(0.2, 1.0, day), night = DONE;
  float h = clamp((p.y - sea) / 1.15, 0.0, 1.0), far = length((p - sun) * vec2(0.8, 1.0));
  // sky: banded toward the horizon, brightest round the sun
  vec3 high = mix(mix(uColorA, uColorB, 0.42), uColorA * 0.62, low);
  high = mix(high, uColorA * 0.3, night);
  vec3 sky = mix(mix(uColorB, vec3(1.0), 0.22), mix(uColorA, uColorB, 0.42), smoothstep(0.0, 0.36, h));
  sky = mix(sky, high, smoothstep(0.24, 0.95, h));
  sky = mix(sky, mix(uColorB, vec3(1.0), 0.4), exp(-far * 2.7) * 0.75);
  sky = mix(sky, uColorA * 0.3, BREAK * (0.35 + 0.5 * h));
  o = lay(o, sky, body);
  vec2 g = p * 13.0, id = floor(g);
  float sh = hash(vec3(id, 1.0));
  o = lay(o, vec3(1.0), smoothstep(0.1, 0.02, length(fract(g) - 0.5 - (vec2(sh, fract(sh * 7.0)) - 0.5) * 0.6)) * step(0.62, sh) * smoothstep(0.2, 0.5, h) * night * (0.6 + 0.4 * sin(t * 3.0 + sh * 40.0)) * body);
  float disc = length(p - sun) - 0.205;
  float up = step(sea, p.y);
  o = lay(o, mix(mix(uColorB, vec3(1.0), 0.72), mix(uColorB, vec3(1.0), 0.25), smoothstep(0.2, -0.2, p.y - sun.y)) , fill(disc) * up * body * (1.0 - 0.35 * BREAK));
  // long clouds, lit from below
  for (int i = 0; i < 4; i++) {
    float k = float(i), y = sea + 0.16 + 0.19 * k;
    float drift = t * (0.05 + 0.025 * k) * (1.0 + 2.0 * STREAM + 3.0 * BREAK) + k * 7.0;
    float n = noise(vec3(p.x * 1.8 + drift, y * 6.0, k)) * 0.65 + noise(vec3(p.x * 5.5 + drift * 1.4, p.y * 7.0, k + 4.0)) * 0.35;
    float thick = (n - 0.47 + 0.16 * BREAK) * 0.36;
    float c = smoothstep(0.0, 0.03, thick - abs(p.y - y) * 0.85);
    float lit = smoothstep(0.05, -0.05, p.y - y) * exp(-abs(p.x - sun.x) * 0.9);
    vec3 cc = mix(mix(uColorA, uColorB, 0.3) * mix(0.95, 0.5, night), mix(uColorB, vec3(1.0), 0.45), lit * (1.0 - 0.8 * night) * (1.0 - 0.8 * BREAK));
    o = lay(o, cc, c * 0.8 * up * body);
  }
  // far islands
  float isle = sea + 0.085 * exp(-pow((p.x + 0.66) * 4.2, 2.0)) + 0.055 * exp(-pow((p.x + 0.42) * 6.0, 2.0)) + 0.05 * exp(-pow((p.x - 0.76) * 5.0, 2.0));
  o = lay(o, mix(uColorA * 0.45, uColorB, 0.12), fill(p.y - isle) * up * body * 0.95);
  // water carries a broken path of light under the sun
  float deep = clamp((sea - p.y) / 0.8, 0.0, 1.0);
  vec3 water = mix(mix(uColorA, uColorB, 0.5), uColorA * 0.24, smoothstep(0.0, 0.75, deep));
  water = mix(water, uColorA * 0.22, 0.45 * night + 0.3 * BREAK);
  float rows = deep / (deep + 0.28) * 26.0;
  float wave = noise(vec3(p.x * mix(16.0, 5.0, deep), rows * 1.6 + t * 0.9, t * 0.4));
  float wide = 0.13 + 0.42 * deep + 0.1 * STREAM;
  float path = smoothstep(wide, wide * 0.2, abs(p.x - sun.x + 0.1 * (wave - 0.5)));
  float spark = smoothstep(0.42, 0.62, wave) * path;
  water = mix(water, mix(uColorB, vec3(1.0), 0.45), spark * (0.92 - 0.45 * night) * (1.0 - 0.6 * BREAK));
  water = mix(water, mix(uColorA, uColorB, 0.55), smoothstep(0.62, 0.78, wave) * 0.35);
  o = lay(o, water, fill(p.y - sea) * body);
  // a sail boat, and birds for tool calls
  vec2 b = p - vec2(0.4 + 0.05 * sin(t * 0.25), sea - 0.075 + 0.007 * sin(t * 1.7));
  float hull = max(abs(b.x) - 0.09 - 0.35 * b.y, abs(b.y) - 0.018);
  float sail = max(max(-b.x + 0.008, b.x - 0.085 + 0.42 * (b.y - 0.02)), max(0.028 - b.y, b.y - 0.2));
  float jib = max(max(b.x + 0.006, -b.x - 0.06 + 0.4 * (b.y - 0.03)), max(0.034 - b.y, b.y - 0.165));
  o = lay(o, uColorA * 0.22, fill(hull) * body);
  o = lay(o, mix(uColorB, vec3(1.0), 0.5) * mix(1.0, 0.55, night), fill(min(sail, jib)) * body);
  for (int i = 0; i < 5; i++) {
    float k = float(i), go = fract(t * 0.14 + 0.09 * k);
    vec2 v = p - vec2(-1.1 + 2.2 * go, 0.42 + 0.12 * sin(k * 2.4) + 0.03 * sin(t * 2.0 + k));
    float flap = 0.35 + 0.3 * sin(t * 9.0 + k * 2.0);
    float bird = max(abs(v.y - flap * abs(v.x) + 1.8 * v.x * v.x) - 0.009, abs(v.x) - 0.062);
    o = lay(o, uColorA * 0.2, fill(bird) * TOOL * body);
  }
  float bolt = abs(p.x - 0.25 - 0.09 * (abs(fract(p.y * 3.2) - 0.5) * 4.0 - 1.0) - 0.15 * p.y) - 0.011;
  o = lay(o, mix(uColorB, vec3(1.0), 0.75), (fill(bolt) + exp(-max(bolt, 0.0) * 24.0) * 0.5) * step(sea, p.y) * step(p.y, 0.62) * BREAK * step(0.72, hash(vec3(floor(t * 6.0), 1.0, 1.0))) * body);
  o = glass(o, p, px);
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
    a: [0.373, 0.373, 0.62],
    b: [0.941, 0.804, 0.784],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.753, 0.18, 0.424],
    b: [1, 0.745, 0.384],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.059, 0.384, 0.69],
    b: [0.561, 0.941, 0.863],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.235, 0.078],
    b: [1, 0.839, 0.369],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.298, 0.384, 0.627],
    b: [0.784, 0.831, 0.957],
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
 * Sunset: the sun going down over the sea.
 * With `progress` set, the sun sinks exactly that far.
 */
export class OrbuxSunset extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 50% 44%,#fff 0 9%,var(--orbux-color-2,#ffc36a) 10% 17%,transparent 18%),linear-gradient(var(--orbux-color,#c43a6a),var(--orbux-color-2,#ffc36a) 57%,var(--orbux-color,#c43a6a) 58%,#241036);border-radius:50%;';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 0.6;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-sunset')) {
  customElements.define('orbux-sunset', OrbuxSunset);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-sunset': OrbuxSunset;
  }
}
