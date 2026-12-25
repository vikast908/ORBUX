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

float filaments(vec3 p, float t, float fine) {
  vec3 q = p;
  q.xz *= rot(t * 0.22 * (0.4 + uMove.x));
  q.xy *= rot(t * 0.13);
  // streaming: the folds comb out into strands that run one way
  q = mix(q, vec3(p.x * 0.55 - t * 1.5, p.y * 3.4, p.z * 1.6), uMove.y);
  vec3 w = vec3(noise(q * 1.7 + t * 0.25), noise(q * 1.7 + 7.3 - t * 0.2), noise(q * 1.7 + 3.1));
  float v = noise(q * 1.5 + (w - 0.5) * 2.6 * (1.0 - uPose.x * 0.75) * (1.0 - uMove.y * 0.7));
  return pow(1.0 - abs(v * 2.0 - 1.0), mix(mix(2.6, 5.5, fine), 2.2, uPose.x));
}

// One notched ring on a tilted plane inside the glass, intersected exactly so its
// edges stay clean at any size. Returns light, plus a soft bloom around it.
float gimbal(vec3 n, vec3 ray, vec2 tilt, float radius, float width, float notches, float turn, float px) {
  vec3 o = n, d = ray;
  o.yz *= rot(tilt.x); d.yz *= rot(tilt.x);
  o.xy *= rot(tilt.y); d.xy *= rot(tilt.y);
  vec3 q = o - d * (o.y / (abs(d.y) < 1e-3 ? 1e-3 : d.y));
  float rad = length(q);
  float off = abs(rad - radius);
  float wave = sin(atan(q.z, q.x) * notches + turn) + 0.45;
  float notch = smoothstep(-0.08, 0.08, wave);
  float bloom = exp(-off * 16.0) * 0.28 * smoothstep(-0.9, 1.3, wave);
  float band = 1.0 - smoothstep(width, width + 2.0 * px + 0.012, off);
  return (band * notch + bloom) * step(rad, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float fine = smoothstep(120.0, 460.0, uRes.y);  // thin filaments shimmer at small sizes
  float t = uTime;
  vec2 p = uv / 0.8 / (1.0 + uPose.z * 0.035 * sin(t * 1.6));
  // error: the body cracks into shards that slide against each other
  vec2 crack = p * rot(0.7);
  float shard = floor(crack.x * 2.6 + 0.35 * sin(crack.y * 3.0));
  p += uPose.y * vec2(-0.644, 0.765) * (mod(shard, 2.0) * 2.0 - 1.0) * 0.055;
  float r = length(p);
  vec3 hot = mix(uColorB, vec3(1.0, 0.95, 0.87), 0.74);

  vec3 outCol = uColorB;
  float alpha = exp(-3.6 * max(r - 1.0, 0.0)) * (1.0 - smoothstep(0.82, 1.0, length(uv)));
  alpha *= 0.2 + 0.14 * uMove.x;

  if (r < 1.0 + px) {
    float z = sqrt(max(0.0, 1.0 - r * r));
    vec3 n = vec3(p, z);
    vec3 ray = refract(vec3(0.0, 0.0, -1.0), n, 0.76);
    // split the actual chord evenly: a fixed step leaves rings where rays exit
    float stride = -2.0 * dot(n, ray) / 14.0;
    vec3 pos = n - ray * stride * 0.5;
    vec3 light = vec3(0.0);
    float through = 1.0;
    for (int i = 0; i < 14; i++) {
      pos += ray * stride;
      float d = filaments(pos * mix(0.8, 1.15, fine), t, fine);
      d *= 1.0 - 0.72 * uMove.z;
      // waiting: the light withdraws and leaves an open centre
      d *= mix(1.0, smoothstep(0.55, 0.85, length(pos)), uMove.w);
      d *= 0.65 + uMove.x * 0.8;
      vec3 c = mix(uColorA, uColorB, smoothstep(0.05, 0.75, d));
      c = mix(c, hot, smoothstep(0.55, 1.15, d));
      float amount = stride / 0.145;
      light += through * c * d * 0.36 * amount;
      through *= 1.0 - clamp(d * 0.3 * amount, 0.0, 0.8);
    }
    vec3 col = mix(uColorA * 0.1, uColorA * 0.42, smoothstep(-1.0, 1.0, p.y * 0.7 + z * 0.5));
    col += light * 1.25;
    // tool calls: three notched rings gear against each other
    float rings = gimbal(n, ray, vec2(0.95, 0.35), 0.78, 0.035, 7.0, t * 4.0, px)
                + gimbal(n, ray, vec2(-0.8, -0.5), 0.56, 0.028, 5.0, -t * 5.0, px)
                + gimbal(n, ray, vec2(1.25, 1.15), 0.34, 0.024, 3.0, t * 6.0, px);
    col += rings * uMove.z * mix(uColorB, hot, 0.65) * 1.25;
    // thin-film rim plus one soft key light, which is what makes it read as glass
    vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.62) + z * 1.15 + p.y * 0.35));
    col += pow(1.0 - z, 2.6) * mix(uColorB, film, 0.5) * (0.72 - 0.25 * uPose.x);
    vec3 bounce = reflect(vec3(0.0, 0.0, -1.0), n);
    col += pow(max(dot(bounce, normalize(vec3(-0.55, 0.72, 0.45))), 0.0), 26.0) * 0.4;
    col += pow(max(dot(bounce, normalize(vec3(0.75, -0.6, 0.2))), 0.0), 40.0) * hot * 0.25;
    col /= 1.0 + dot(col, vec3(0.3, 0.59, 0.11)) * 0.42;  // tone-map on luminance to keep the hue
    float body = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
    outCol = mix(outCol, pow(max(col, 0.0), vec3(0.92)), body);
    // clear glass: only the light and the rim are opaque, the rest shows the page
    float solid = clamp(0.3 + dot(light, vec3(0.36)) + rings * uMove.z + pow(1.0 - z, 2.0) * 0.6, 0.0, 1.0);
    // opacity is the brightest channel, so the hue stays pure on a white page
    vec3 lit = pow(max(col, 0.0), vec3(0.92));
    solid = clamp(max(max(lit.r, max(lit.g, lit.b)), solid), 0.0, 1.0);
    outCol = mix(outCol, min(lit / max(solid, 0.02), 1.0), body);
    alpha = mix(alpha, solid, body);
  }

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
    a: [0.173, 0.208, 0.408],
    b: [0.455, 0.514, 0.769],
    move: [0.22, 0, 0, 0],
    pose: [0.7, 0, 0.6, 0],
  },
  thinking: {
    a: [0.239, 0.169, 0.839],
    b: [0.627, 0.482, 1],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0.3, 0],
  },
  streaming: {
    a: [0.016, 0.416, 0.549],
    b: [0.145, 0.804, 0.816],
    move: [1, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.651, 0.239, 0.039],
    b: [1, 0.596, 0.22],
    move: [0.7, 0, 1, 0],
    pose: [0.2, 0, 0, 0],
  },
  waiting: {
    a: [0.231, 0.298, 0.4],
    b: [0.561, 0.663, 0.8],
    move: [0.3, 0, 0, 1],
    pose: [0.6, 0, 1, 0],
  },
  done: {
    a: [0.039, 0.478, 0.271],
    b: [0.31, 0.851, 0.541],
    move: [0.32, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.659, 0.071, 0.11],
    b: [1, 0.314, 0.251],
    move: [0.42, 0, 0, 0],
    pose: [0.1, 1, 0, 0],
  },
  cancelled: {
    a: [0.333, 0.337, 0.361],
    b: [0.643, 0.647, 0.675],
    move: [0.12, 0, 0, 0],
    pose: [0.9, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Pulse Orb: a glass sphere with light folding through it. The signature OrbUX visual.
 *
 * Self-contained raw WebGL (no third-party library): one full-screen pass that
 * refracts each ray into the sphere and marches a filament field inside it.
 * Every state has its own gesture, so it reads without color; `progress` (0..1)
 * draws an optional ring. Falls back to a CSS gradient if WebGL is unavailable.
 */
export class OrbuxPulseOrb extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 35% 30%,var(--orbux-color-2,#a07bff),var(--orbux-color,#3d2bd6) 70%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.35 + (this.#now[6] ?? 0) * 0.9;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-pulse-orb')) {
  customElements.define('orbux-pulse-orb', OrbuxPulseOrb);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-pulse-orb': OrbuxPulseOrb;
  }
}
