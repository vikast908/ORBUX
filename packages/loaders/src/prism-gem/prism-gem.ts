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

// Nearest entry, second entry, nearest exit for one pair of parallel facets.
vec3 gNear, gFar;
vec3 span;
void facet(vec3 o, vec3 d, vec3 n, float w) {
  float along = dot(d, n), at = dot(o, n);
  float inv = 1.0 / (abs(along) < 1e-5 ? 1e-5 : along);
  float a = (-w - at) * inv, b = (w - at) * inv;
  float lo = min(a, b), hi = max(a, b);
  if (lo > span.x) { span.y = span.x; span.x = lo; gNear = -sign(along) * n; } else span.y = max(span.y, lo);
  if (hi < span.z) { span.z = hi; gFar = sign(along) * n; }
}
void stone(vec3 o, vec3 d) {
  span = vec3(-9.0, -9.0, 9.0);
  gNear = gFar = vec3(0.0, 0.0, 1.0);
  facet(o, d, vec3(0.0, 0.5257, 0.8507), 0.72);
  facet(o, d, vec3(0.0, 0.5257, -0.8507), 0.72);
  facet(o, d, vec3(0.5257, 0.8507, 0.0), 0.72);
  facet(o, d, vec3(0.5257, -0.8507, 0.0), 0.72);
  facet(o, d, vec3(0.8507, 0.0, 0.5257), 0.72);
  facet(o, d, vec3(0.8507, 0.0, -0.5257), 0.72);
  facet(o, d, vec3(0.0, 1.0, 0.0), 0.75);
  facet(o, d, vec3(0.5774), 0.77);
  facet(o, d, vec3(0.5774, 0.5774, -0.5774), 0.77);
  facet(o, d, vec3(0.5774, -0.5774, 0.5774), 0.77);
  facet(o, d, vec3(-0.5774, 0.5774, 0.5774), 0.77);
}

vec3 room(vec3 d, float t) {
  float k = 0.5 + 0.5 * d.y;
  vec3 c = mix(uColorA * 0.14, uColorA * 0.95, k * k);
  c = mix(c, uColorB, smoothstep(0.45, 0.8, 0.5 + 0.5 * dot(d, normalize(vec3(0.7, 0.2, 0.5)))));
  // hard-edged lights, so the stone sparkles instead of glowing evenly
  float lamps = smoothstep(0.72, 0.78, sin(d.x * 7.0 + 1.0) * sin(d.y * 6.0 + d.z * 3.0 + 0.6));
  c += mix(uColorB, vec3(1.0), 0.75) * lamps * (1.5 - 0.7 * uPose.x);
  c += vec3(1.0) * smoothstep(0.86, 0.9, dot(d, normalize(vec3(-0.4, 0.75, 0.5)))) * 1.6;
  // streaming: a sheet of light sweeps through the stone
  c += mix(uColorB, vec3(1.0), 0.5) * uMove.y * pow(0.5 + 0.5 * sin(d.x * 3.4 - t * 3.4), 10.0) * 1.3;
  return c;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 p = uv / (1.0 + uPose.z * 0.03 * sin(t * 1.5));
  // error: the body cracks into shards that slide against each other
  vec2 crack = p * rot(0.7);
  float shard = floor(crack.x * 2.6 + 0.35 * sin(crack.y * 3.0));
  p += uPose.y * vec2(-0.644, 0.765) * (mod(shard, 2.0) * 2.0 - 1.0) * 0.055;
  float yaw = t * 0.45, pitch = 0.42 + 0.22 * sin(t * 0.31) * (1.0 - uPose.x);
  vec3 o = vec3(p, 3.0), d = vec3(0.0, 0.0, -1.0);
  o.yz *= rot(pitch); d.yz *= rot(pitch);
  o.xz *= rot(yaw); d.xz *= rot(yaw);
  stone(o, d);
  float cover = smoothstep(0.0, px * 3.0, span.z - span.x);
  vec3 outCol = vec3(0.0);
  float alpha = 0.0;
  if (cover > 0.0) {
    vec3 n = gNear;
    float edge = 1.0 - smoothstep(0.004, 0.012 + px * 1.6, span.x - span.y);
    vec3 at = o + d * span.x;
    vec3 inside = refract(d, n, 0.62);
    vec3 glass = vec3(0.0);
    float keep = 1.0;
    for (int i = 0; i < 4; i++) {
      stone(at - inside * 0.001, inside);
      at += inside * max(span.z - 0.002, 0.0);
      vec3 g = -gFar;
      // each colour leaves at its own angle, which is what splits the light
      vec3 leave = normalize(inside + gFar * 0.55);
      vec3 side = cross(gFar, inside) * (0.3 + 0.16 * uMove.x) * (1.0 - 0.75 * uPose.y);
      vec3 c = vec3(room(normalize(leave + side), t).r, room(leave, t).g, room(normalize(leave - side), t).b);
      glass += c * keep * 0.52;
      keep *= 0.6;
      inside = reflect(inside, g);
    }
    // tool calls: facets fire one after another
    float turn = hash(floor(n * 9.0 + 0.5) + 3.0);
    float fire = uMove.z * smoothstep(0.62, 0.9, fract(turn * 5.0 + t * 0.7));
    vec3 hot = mix(uColorB, vec3(1.0), 0.55);
    float fres = pow(1.0 - abs(dot(d, n)), 3.0);
    vec3 col = glass + room(reflect(d, n), t) * (0.12 + 0.6 * fres);
    col = mix(col, hot, fire * 0.8);
    col = mix(col, mix(uColorA, uColorB, 0.5 + 0.5 * n.y) * 0.8, uPose.w * 0.7);
    col += edge * hot * 0.4 * (1.0 - uPose.w * 0.6);
    col /= 1.0 + dot(col, vec3(0.3, 0.59, 0.11)) * 0.3;
    float lum = dot(col, vec3(0.3, 0.59, 0.11));
    outCol = pow(max(col, 0.0), vec3(0.9));
    alpha = clamp(0.62 + lum * 0.5 + edge * 0.3, 0.0, 1.0);
    // waiting: the stone clears until only its edges hold
    float shell = max(edge, 0.1 + fres * 0.25);
    alpha = mix(alpha, shell, uMove.w);
    outCol = mix(outCol, hot, uMove.w * edge);
    alpha *= cover;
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
    a: [0.302, 0.31, 0.588],
    b: [0.69, 0.651, 0.886],
    move: [0.15, 0, 0, 0],
    pose: [0.6, 0, 0.4, 0],
  },
  thinking: {
    a: [0.416, 0.302, 1],
    b: [1, 0.541, 0.753],
    move: [0.55, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.059, 0.455, 0.847],
    b: [0.478, 0.957, 0.918],
    move: [0.8, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.769, 0.282, 0.055],
    b: [1, 0.788, 0.341],
    move: [0.5, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.357, 0.443, 0.612],
    b: [0.769, 0.847, 0.965],
    move: [0.2, 0, 0, 1],
    pose: [0.3, 0, 0.8, 0],
  },
  done: {
    a: [0.055, 0.541, 0.314],
    b: [0.608, 0.961, 0.69],
    move: [0.2, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.722, 0.078, 0.149],
    b: [1, 0.541, 0.361],
    move: [0.7, 0, 0, 0],
    pose: [0, 1, 0, 0],
  },
  cancelled: {
    a: [0.373, 0.38, 0.416],
    b: [0.663, 0.671, 0.702],
    move: [0.05, 0, 0, 0],
    pose: [0.9, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Prism Gem: a cut stone that splits light. Rays refract in, bounce between real
 * facets, and leave as separate colours. While waiting only its edges remain.
 */
export class OrbuxPrismGem extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:conic-gradient(from 20deg,var(--orbux-color,#6a4dff),var(--orbux-color-2,#ff8ac0),#fff,var(--orbux-color,#6a4dff));clip-path:polygon(50% 4%,90% 27%,90% 73%,50% 96%,10% 73%,10% 27%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.3 + (this.#now[6] ?? 0) * 0.8;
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
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('orbux-prism-gem')) {
  customElements.define('orbux-prism-gem', OrbuxPrismGem);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-prism-gem': OrbuxPrismGem;
  }
}
