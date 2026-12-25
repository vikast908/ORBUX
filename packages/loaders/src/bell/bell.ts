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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / 0.86 / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  vec4 o = vec4(0.0);
  float swing = (0.13 + 0.12 * ENERGY) * sin(t * 2.6);
  swing = mix(swing, 0.42 * sin(t * 4.2), STREAM);
  float hit = fract(t * 1.3);
  swing = mix(swing, 0.26 * exp(-hit * 2.6) * sin(hit * 17.0), TOOL);
  swing = mix(swing, 0.05 * sin(t * 1.5), WAIT);
  swing = mix(swing, 0.07 * sin(t * 2.0), DONE);
  swing = mix(swing, 0.2 + 0.05 * sin(t * 21.0), BREAK) * (1.0 - DULL);
  vec2 pivot = vec2(0.0, 0.74);
  vec2 q = (p - pivot) * rot(-swing);
  // sound leaves the lip on both sides
  vec2 m = p - vec2(0.0, -0.18);
  float reach = length(m);
  float loud = max(STREAM * (0.55 + 0.45 * sin(t * 8.4)), TOOL * exp(-hit * 1.6));
  loud = max(loud, 0.3 * ENERGY * (1.0 - WAIT)) * (1.0 - BREAK * 0.4) * (1.0 - DULL);
  float arcs = pow(0.5 + 0.5 * cos(reach * 30.0 - t * 8.0), 6.0) * smoothstep(0.62, 0.72, reach) * smoothstep(0.9, 0.35, abs(atan(m.y, abs(m.x))));
  o = lay(o, mix(uColorA, uColorB, 0.5), arcs * loud);
  float one = fract(t * 0.55);
  float ring0 = line(reach - 0.45 - 0.55 * one, 0.012) * (1.0 - one);
  o = lay(o, mix(uColorB, vec3(1.0), 0.2), ring0 * DONE);
  o = lay(o, uColorB, exp(-max(reach - 0.5, 0.0) * 6.0) * 0.16 * (1.0 - DULL) * smoothstep(0.98, 0.7, r));
  // hanger
  float loop0 = abs(length(q) - 0.085) - 0.03;
  o = lay(o, metal(q.x / 0.12), fill(loop0));
  // clapper lags behind the bell
  vec2 e = (p - pivot) * rot(-swing * 0.25 + 0.3 * (STREAM * sin(t * 4.2 - 1.2) + TOOL * exp(-hit * 3.0)));
  o = lay(o, uColorA * 0.4, fill(max(abs(e.x) - 0.022, abs(e.y + 0.95) - 0.3)));
  o = ball(o, e - vec2(0.0, -1.33), 0.115, uColorA * 0.42, mix(uColorA, uColorB, 0.75));
  // inside of the mouth, then the bell
  float y = -q.y, u = clamp((y - 0.1) / 1.1, 0.0, 1.0);
  o = lay(o, uColorA * 0.2, fill(oval(q - vec2(0.0, -1.18), vec2(0.6, 0.085))));
  float wide = 0.235 * sqrt(clamp(u / 0.1, 0.0, 1.0)) + 0.13 * smoothstep(0.05, 0.6, u) + 0.25 * pow(u, 4.5);
  float lip = -0.075 * sqrt(max(0.0, 1.0 - q.x * q.x / 0.38));
  float d = max(abs(q.x) - wide, max(0.1 - y, y - 1.17 - lip));
  float x = clamp(q.x / max(wide, 0.02), -1.0, 1.0);
  vec3 gold = metal(x * 0.95) * (0.82 + 0.3 * (1.0 - u));
  float curve = 0.05 * sqrt(max(0.0, 1.0 - x * x));
  float band0 = y - curve;
  float groove = min(abs(band0 - 0.36), min(abs(band0 - 0.41), min(abs(band0 - 0.93), abs(band0 - 0.98))));
  gold = mix(gold, uColorA * 0.35, smoothstep(0.014, 0.004, groove) * 0.75);
  gold = mix(gold, mix(uColorB, vec3(1.0), 0.4), smoothstep(0.02, 0.0, abs(groove - 0.02)) * 0.3);
  // a row of small stars between the grooves
  vec2 st = vec2(fract(asin(x) * 2.2) - 0.5, (band0 - 0.67) * 5.0);
  float sa = atan(st.x, -st.y), sd = length(st) * (1.0 + 0.35 * cos(sa * 5.0)) - 0.25;
  gold = mix(gold, mix(uColorA * 0.5, uColorB, 0.35), smoothstep(0.05, -0.05, sd) * sqrt(max(0.0, 1.0 - x * x)) * 0.75);
  float sweep = exp(-pow((x + 1.5 - 3.0 * fract(t * 0.3)) * 4.0, 2.0));
  gold = mix(gold, vec3(1.0), sweep * 0.35 * (1.0 - DULL) * (1.0 - WAIT));
  o = lay(o, gold, fill(d));
  float jag = 0.12 + 0.05 * (abs(fract(y * 4.5) - 0.5) * 4.0 - 1.0);
  float crack = abs(q.x - jag) - 0.03 * smoothstep(0.42, 1.15, y);
  o = lay(o, uColorA * 0.08, fill(max(crack, 0.45 - y)) * fill(d) * BREAK);
  o = lay(o, mix(uColorB, vec3(1.0), 0.4), line(max(crack, 0.45 - y), 0.006) * fill(d) * BREAK);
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
    a: [0.439, 0.439, 0.549],
    b: [0.863, 0.863, 0.918],
    move: [0.12, 0, 0, 0],
    pose: [0.3, 0, 0.5, 0],
  },
  thinking: {
    a: [0.722, 0.447, 0.047],
    b: [1, 0.894, 0.557],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.816, 0.541, 0.031],
    b: [1, 0.941, 0.659],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.282, 0.047],
    b: [1, 0.808, 0.345],
    move: [0.55, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.384, 0.471, 0.627],
    b: [0.816, 0.871, 0.957],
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
 * Bell: a golden bell that swings while speaking.
 * It cracks on error and gives one clear ring when the work is done.
 */
export class OrbuxBell extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle at 50% 88%,var(--orbux-color,#b8740f) 0 8%,transparent 9%),linear-gradient(90deg,var(--orbux-color,#b8740f),var(--orbux-color-2,#ffe28a) 40%,var(--orbux-color,#b8740f));clip-path:polygon(44% 8%,56% 8%,70% 26%,74% 62%,88% 78%,58% 80%,58% 94%,42% 94%,42% 80%,12% 78%,26% 62%,30% 26%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-bell')) {
  customElements.define('orbux-bell', OrbuxBell);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-bell': OrbuxBell;
  }
}
