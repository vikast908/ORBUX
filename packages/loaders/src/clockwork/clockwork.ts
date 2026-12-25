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

// A clear shell in front of everything: a tinted rim and one window reflection.
vec4 glass(vec4 o, vec2 p, float px) {
  float r = length(p), body = smoothstep(1.0 + px, 1.0 - px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  o = lay(o, mix(uColorA, uColorB, 0.55 + 0.45 * p.y), (pow(1.0 - z, 2.6) * 0.75 + 0.04) * body);
  vec2 k = (p - vec2(-0.45, 0.53)) * rot(-0.72);
  float shine = smoothstep(0.22, 0.14, abs(k.x)) * smoothstep(0.09, 0.04, abs(k.y + k.x * k.x * 1.1));
  return lay(o, vec3(1.0), shine * 0.5 * body * (1.0 - 0.6 * DULL));
}
vec4 gear(vec4 o, vec2 p, vec2 c, float radius, float teeth, float turn, float tone, float px) {
  vec2 q = p - c;
  float rad = length(q), a = atan(q.y, q.x) - turn;
  float tooth = clamp(cos(a * teeth) * 2.2, -1.0, 1.0);
  float outer = radius + 0.032 * tooth;
  float shape = smoothstep(px, -px, rad - outer);
  // a rim, five spokes and a hub: the rest is open
  float spoke = abs(fract(a / 6.2831853 * 5.0) - 0.5) * 6.2831853 / 5.0 * rad;
  float open = smoothstep(radius * 0.76 + px, radius * 0.76 - px, rad) * smoothstep(radius * 0.3 - px, radius * 0.3 + px, rad);
  open *= smoothstep(radius * 0.09, radius * 0.09 + px * 2.0, spoke);
  float hole = smoothstep(radius * 0.1 + px, radius * 0.1 - px, rad);
  shape *= (1.0 - open) * (1.0 - hole);
  float shade = smoothstep(0.0, 0.1, length(p - c - vec2(0.035, -0.045)) - outer);
  o.rgb = mix(o.rgb * 0.45, o.rgb, max(shade, 0.0));
  // brushed metal: bright where the turning grain faces the light
  float grain = 0.5 + 0.5 * cos((atan(q.y, q.x) - 2.2) * 2.0);
  float edge = smoothstep(0.05, 0.0, abs(rad - outer)) + smoothstep(0.035, 0.0, abs(rad - radius * 0.76)) * 0.6;
  vec3 col = mix(uColorA * 0.5, uColorB, clamp(tone + 0.42 * grain + 0.25 * edge - 0.3 * rad / radius * 0.4, 0.0, 1.0));
  col += vec3(1.0) * pow(grain, 14.0) * 0.28 * (1.0 - DULL);
  return lay(o, col, shape);
}
// Where a gear must stand so that its teeth fall between its neighbour's.
float mesh(float turn, float n1, float n2, float dir) {
  return dir + 3.14159265 - (3.14159265 - n1 * (dir - turn)) / n2;
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float body = smoothstep(1.0 + px, 1.0 - px, r);
  float beat = t * 2.4, tick = (floor(beat) + smoothstep(0.0, 0.3, fract(beat))) * 0.3927;
  float turn = mix(t * 0.75, tick, max(TOOL, WAIT));
  turn = mix(turn, 0.1 * sin(t * 26.0) * 0.35, BREAK);
  turn += STREAM * t * 0.9;
  o = lay(o, uColorA * 0.35, body * 0.3);
  vec2 c1 = vec2(-0.27, -0.18);
  float d2 = 0.62, d3 = -0.95, d4 = 2.35, d5 = -0.05;
  vec2 c2 = c1 + vec2(cos(d2), sin(d2)) * 0.70;
  vec2 c3 = c1 + vec2(cos(d3), sin(d3)) * 0.62;
  vec2 c4 = c1 + vec2(cos(d4), sin(d4)) * 0.62;
  float t2 = mesh(turn, 18.0, 12.0, d2);
  c2 += BREAK * vec2(0.05, 0.07);
  o = gear(o, p, vec2(0.3, -0.12), 0.56, 26.0, -turn * 0.4, 0.02, px);
  o = gear(o, p, c3, 0.22, 9.0, mesh(turn, 18.0, 9.0, d3), 0.16, px);
  o = gear(o, p, c4, 0.22, 9.0, mesh(turn, 18.0, 9.0, d4), 0.2, px);
  o = gear(o, p, c1, 0.40, 18.0, turn, 0.32, px);
  o = gear(o, p, c2, 0.29, 12.0, t2, 0.42, px);
  float called = TOOL * mod(floor(beat), 3.0);
  vec2 lit = called < 0.5 ? c1 : called < 1.5 ? c2 : c4;
  o = lay(o, mix(uColorB, vec3(1.0), 0.5), exp(-length(p - lit) * 13.0) * (0.2 + TOOL + STREAM * 0.6) * (1.0 - WAIT) * (1.0 - DULL));
  o.a *= body;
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
    a: [0.486, 0.416, 0.361],
    b: [0.847, 0.78, 0.682],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.69, 0.392, 0.11],
    b: [1, 0.875, 0.588],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.122, 0.525, 0.659],
    b: [0.659, 0.984, 0.933],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.314, 0.055],
    b: [1, 0.824, 0.341],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.42, 0.463, 0.565],
    b: [0.788, 0.835, 0.918],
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
 * Clockwork: brass gears that mesh and turn inside clear glass.
 * They tick step by step for tool calls and jam on error.
 */
export class OrbuxClockwork extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:repeating-conic-gradient(var(--orbux-color,#b5782a) 0 12deg,var(--orbux-color-2,#ffd98a) 12deg 24deg);mask:radial-gradient(circle,transparent 22%,#000 24% 66%,transparent 68%);border-radius:50%;';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-clockwork')) {
  customElements.define('orbux-clockwork', OrbuxClockwork);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-clockwork': OrbuxClockwork;
  }
}
