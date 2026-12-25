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

// Distance to a segment, and how far along it the nearest point is.
vec2 seg(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  float h = clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(length(q - d * h), h);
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
float puff(vec3 p) {
  // turning each octave hides the grid the noise is built on
  float n = noise(p) * 0.46;
  p.xy *= rot(0.9); p.yz *= rot(0.7);
  n += noise(p * 2.1 + 3.0) * 0.3;
  p.xz *= rot(1.1); p.xy *= rot(0.6);
  return n + noise(p * 4.6 + 7.0) * 0.24;
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = smoothstep(1.0 + px, 1.0 - px, r);
  if (r < 1.0) {
    float z = sqrt(1.0 - r * r);
    float clear0 = smoothstep(0.4, 1.0, CALM) * (1.0 - DULL);
    // sky behind: it only shows once the clouds part
    vec3 sky = mix(uColorB, uColorA, smoothstep(-0.9, 1.0, p.y));
    o = lay(o, sky, body * mix(0.3, 0.75, clear0));
    float sun = length(p - vec2(0.2, 0.22));
    o = lay(o, mix(uColorB, vec3(1.0), 0.7), (smoothstep(0.24 + px, 0.24 - px, sun) + exp(-sun * 4.0) * 0.6) * clear0);
    float flashAt = floor(t * mix(1.6, 5.0, BREAK)), when = fract(t * mix(1.6, 5.0, BREAK));
    float flash = exp(-when * 5.0) * step(0.35, hash(vec3(flashAt, 1.0, 1.0)));
    vec3 spot = (vec3(hash(vec3(flashAt, 2.0, 1.0)), hash(vec3(flashAt, 3.0, 1.0)), hash(vec3(flashAt, 4.0, 1.0))) - 0.5) * 1.2;
    float charge = flash * clamp(TOOL + BREAK * 1.4 + 0.4 * ENERGY * (1.0 - STREAM), 0.0, 1.5) * (1.0 - CALM);
    vec3 light = vec3(0.0);
    float through = 1.0, stride = 2.0 * z / 14.0;
    vec3 sunDir = normalize(vec3(-0.5, 0.8, 0.5));
    for (int i = 0; i < 14; i++) {
      vec3 q = vec3(p, z - stride * (float(i) + 0.5));
      vec3 w = q;
      w.xz *= rot(t * 0.28);
      w.x -= STREAM * t * 0.9;
      w += vec3(0.0, -t * 0.08, 0.0);
      float n = puff(w * 2.1);
      float cover = mix(0.44, 0.68, clear0) - 0.06 * ENERGY;
      cover += WAIT * smoothstep(-0.5, 0.25, q.y) * 0.5;
      float d = smoothstep(cover, cover + 0.2, n);
      if (d > 0.01) {
        float shade = clamp((n - puff((w + sunDir * 0.16) * 2.1)) * 3.4 + 0.5, 0.0, 1.0);
        vec3 c = mix(uColorA * 0.42, mix(uColorB, vec3(1.0), 0.35 * (1.0 - DULL)), shade * (0.6 + 0.4 * smoothstep(-0.9, 0.7, q.y)));
        c += mix(uColorB, vec3(1.0), 0.7) * charge * exp(-length(q - spot) * 3.2) * 1.6;
        float a = clamp(d * stride * 5.2, 0.0, 1.0);
        light += through * a * c;
        through *= 1.0 - a;
      }
    }
    float a = 1.0 - through;
    o = lay(o, light / max(a, 1e-3), a * body);
    // a forked bolt
    float bolt = 9.0;
    vec2 at = vec2(spot.x * 0.5, 0.62);
    for (int i = 0; i < 7; i++) {
      float k = float(i);
      vec2 to = at + vec2((hash(vec3(k, flashAt, 5.0)) - 0.5) * 0.42, -0.19);
      bolt = min(bolt, seg(p, at, to).x + k * 0.0012);
      if (i == 2 || i == 4) bolt = min(bolt, seg(p, to, to + vec2((hash(vec3(k, flashAt, 8.0)) - 0.5) * 0.7, -0.24)).x + 0.008);
      at = to;
    }
    float strike = BREAK * smoothstep(0.75, 0.0, when) * body;
    o = lay(o, uColorB, exp(-bolt * 16.0) * strike * 0.85);
    o = lay(o, vec3(1.0), smoothstep(0.018 + px, 0.006, bolt) * strike);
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
    a: [0.337, 0.384, 0.557],
    b: [0.792, 0.835, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.267, 0.275, 0.643],
    b: [0.765, 0.796, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.078, 0.408, 0.62],
    b: [0.729, 0.957, 1],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.541, 0.29, 0.471],
    b: [1, 0.851, 0.627],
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
    a: [0.082, 0.514, 0.753],
    b: [0.616, 0.941, 0.753],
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
 * Storm Globe: clouds churning inside a glass ball.
 * An error is lightning, and the sky clears when the work is done.
 */
export class OrbuxStormGlobe extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 40% 30%,var(--orbux-color-2,#c6d4ff),var(--orbux-color,#3d3f8c) 58%,transparent 70%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-storm-globe')) {
  customElements.define('orbux-storm-globe', OrbuxStormGlobe);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-storm-globe': OrbuxStormGlobe;
  }
}
