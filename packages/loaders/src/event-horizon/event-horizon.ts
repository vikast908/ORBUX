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

vec4 disk(vec3 hit, float t) {
  float rad = length(hit.xz);
  float inner = mix(2.1, 2.5, uMove.w), outer = mix(5.0, 4.0, uMove.w);
  float band = smoothstep(inner, inner + 0.35, rad) * (1.0 - smoothstep(outer - 1.7, outer, rad));
  if (band <= 0.0) return vec4(0.0);
  vec2 d = hit.xz / rad;
  vec2 q = d * rot(t * (0.9 + uMove.y * 0.9) - rad * 1.15);
  float streak = noise(vec3(q * 2.1, rad * 2.4));
  float fine = noise(vec3(q * 5.5, rad * 7.5 + 3.0));
  float gas = mix(0.2 + 1.35 * streak * (0.45 + fine), 0.9 + 0.25 * fine, uPose.x);
  // streaming: matter pours inward along spiral arms
  float arms = 0.5 + 0.5 * sin(atan(d.y, d.x) * 2.0 + rad * 2.6 + t * 3.2);
  gas = mix(gas, 0.25 + 1.9 * arms * arms * (0.5 + fine), uMove.y * 0.85);
  // tool calls: the disk clumps into separate bodies on their own orbits
  float lane = floor((rad - 1.9) / 0.8);
  vec2 o = d * rot(t * (1.7 - lane * 0.32));
  float clump = smoothstep(0.1, 0.85, sin(atan(o.y, o.x) * (3.0 + lane)));
  gas = mix(gas, clump * 2.1 * smoothstep(0.5, 0.25, abs(fract((rad - 1.9) / 0.8) - 0.5)), uMove.z);
  // error: ragged gaps
  gas *= mix(1.0, 2.0 * smoothstep(0.42, 0.62, noise(vec3(q * 1.6, rad * 1.3 + 8.0))), uPose.y);
  float heat = pow(clamp((5.2 - rad) / 3.1, 0.0, 1.0), 1.3);
  vec3 c = mix(uColorA, uColorB, smoothstep(0.05, 0.6, heat * (0.6 + 0.6 * gas)));
  c = mix(c, mix(uColorB, vec3(1.0, 0.97, 0.92), 0.85), smoothstep(0.55, 1.15, heat * (0.5 + 0.7 * gas)));
  float doppler = 1.0 + 0.5 * d.x;
  float glow = band * gas * (0.45 + 0.9 * heat) * doppler * (0.7 + 0.5 * uMove.x) * (1.0 - 0.5 * uPose.w);
  return vec4(c, clamp(glow, 0.0, 1.0));
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  float roll = 0.32 + uPose.y * 0.22 * sin(t * 1.7);
  float tilt = 0.24 + 0.05 * sin(t * 0.25) + 0.16 * uMove.w;
  vec2 v = uv * rot(roll) * 5.4 / (1.0 + uPose.z * 0.03 * sin(t * 1.4));
  vec3 pos = vec3(v, 7.0), dir = vec3(0.0, 0.0, -1.0);
  pos.yz *= rot(-tilt); dir.yz *= rot(-tilt);
  vec3 m = cross(pos, dir);
  float h2 = dot(m, m);
  vec3 light = vec3(0.0);
  float clear = 1.0, shadow = 0.0, passes = 0.0, closest = 9.0;
  for (int i = 0; i < 72; i++) {
    float r = length(pos);
    closest = min(closest, r);
    if (r < 1.0) { shadow = 1.0; break; }
    if (r > 7.6 && dot(pos, dir) > 0.0) break;
    float h = clamp(r * 0.13, 0.05, 0.7);
    dir += -1.5 * h2 * pos / pow(r, 5.0) * h;
    vec3 next = pos + dir * h;
    if (pos.y * next.y < 0.0) {
      vec4 d = disk(mix(pos, next, pos.y / (pos.y - next.y)), t);
      // light that loops the hole more than once is thinner than a pixel
      d.a *= step(passes, 1.5);
      passes += 1.0;
      light += clear * d.a * d.rgb;
      clear *= 1.0 - d.a;
    }
    pos = next;
  }
  // the photon ring: a soft line where light almost fell in
  float ring0 = (1.0 - shadow) * min(exp(-(closest - 1.35) * 6.0), 1.0) * (0.4 + 0.5 * uMove.w);
  light += clear * ring0 * mix(uColorB, vec3(1.0), 0.35);
  clear *= 1.0 - clamp(ring0, 0.0, 1.0);
  float seen = 1.0 - clear;
  float alpha = max(shadow, seen);
  vec3 outCol = shadow > 0.5 ? light : light / max(seen, 1e-3);
  alpha *= 1.0 - smoothstep(0.93, 1.0, length(uv));
  gl_FragColor = vec4(pow(max(outCol, 0.0), vec3(0.85)), alpha);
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
    a: [0.29, 0.247, 0.541],
    b: [0.663, 0.608, 0.902],
    move: [0.1, 0, 0, 0],
    pose: [0.5, 0, 0.4, 0],
  },
  thinking: {
    a: [0.824, 0.22, 0.118],
    b: [1, 0.706, 0.329],
    move: [0.5, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.078, 0.392, 0.878],
    b: [0.455, 0.937, 1],
    move: [0.95, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.788, 0.247, 0.561],
    b: [1, 0.769, 0.42],
    move: [0.5, 0, 1, 0],
    pose: [0, 0, 0, 0],
  },
  waiting: {
    a: [0.318, 0.412, 0.604],
    b: [0.812, 0.878, 0.984],
    move: [0.35, 0, 0, 1],
    pose: [0.8, 0, 0.8, 0],
  },
  done: {
    a: [0.059, 0.561, 0.322],
    b: [0.616, 0.961, 0.682],
    move: [0.25, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: {
    a: [0.702, 0.063, 0.122],
    b: [1, 0.416, 0.239],
    move: [0.9, 0, 0, 0],
    pose: [0, 1, 0, 0],
  },
  cancelled: {
    a: [0.349, 0.357, 0.388],
    b: [0.639, 0.647, 0.678],
    move: [0.05, 0, 0, 0],
    pose: [0.8, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Event Horizon: a black hole that bends its own accretion disk. Light paths are
 * integrated per pixel, so the far side of the disk lifts over the shadow.
 */
export class OrbuxEventHorizon extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,#000 30%,#fff 33%,var(--orbux-color-2,#ffb454) 38%,var(--orbux-color,#d2381e) 52%,transparent 70%);';
  }

  protected override maxPixels(): number {
    return 800_000;
  }

  protected override timeScale(): number {
    return 0.3 + (this.#now[6] ?? 0) * 0.9;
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-event-horizon')) {
  customElements.define('orbux-event-horizon', OrbuxEventHorizon);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-event-horizon': OrbuxEventHorizon;
  }
}
