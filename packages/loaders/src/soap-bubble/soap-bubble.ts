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

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float px = 2.5 / min(uRes.x, uRes.y);
  float t = uTime;
  vec2 dir = uv / max(length(uv), 1e-4);
  float wobble = (noise(vec3(dir * 1.5, t * 0.8)) - 0.5) * 0.13 * (0.35 + uMove.x) * (1.0 - uPose.x);
  vec2 p = uv / 0.8 / (1.0 + wobble + uPose.z * 0.03 * sin(t * 1.5));
  float r = length(p);
  float body = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec3 n = vec3(p, z);
  vec3 s = n; s.xz *= rot(t * 0.22);

  vec3 w = vec3(noise(s * 1.5 + t * 0.22), noise(s * 1.5 + 5.0 - t * 0.17), noise(s * 1.5 + 9.0)) - 0.5;
  float flow = noise(s * vec3(1.3, 2.4, 1.3) + w * 3.0);
  // streaming: the film runs sideways in long bands
  flow = mix(flow, noise(vec3(p.x * 0.7 - t * 1.3, p.y * 4.2 + w.x * 2.0, 1.0)), uMove.y);
  // tool calls: the film becomes tiles that change one at a time
  vec3 g = n; g.xz *= rot(t * 0.35);
  float row = floor((asin(clamp(g.y, -1.0, 1.0)) / 3.14159 + 0.5) * 7.0);
  float col0 = floor((atan(g.z, g.x) / 6.2831853 + 0.5) * 12.0);
  float seed = hash(vec3(row, col0, 2.0));
  flow = mix(flow, hash(vec3(row, col0, floor(t * 1.3 + seed * 7.0))), uMove.z);
  flow = mix(flow, 0.5 + 0.12 * sin(t * 0.6), uPose.x * 0.8);

  float thick = flow * 1.35 - p.y * 0.42 + (1.0 - z) * 1.5;
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.67) + thick * 1.4));
  vec3 tint = mix(uColorA, uColorB, smoothstep(0.25, 0.75, fract(thick * 0.9)));
  vec3 col = mix(tint * (0.75 + 0.6 * film), 0.35 + 0.65 * film, 0.34);
  col = mix(col, tint, uPose.w);

  float rim = pow(1.0 - z, 1.6);
  float sheen = 0.16 + 0.42 * smoothstep(0.35, 0.8, flow) * (0.45 + uMove.x);
  float alpha = clamp(rim * 1.05 + sheen * (1.0 - 0.75 * uMove.w), 0.0, 1.0);
  // two window reflections: one on the near wall, one upside down on the far wall
  vec2 a = (p - vec2(-0.42, 0.5)) * rot(-0.72);
  vec2 b = (p - vec2(0.44, -0.5)) * rot(-0.72);
  float near = smoothstep(0.24, 0.16, abs(a.x)) * smoothstep(0.115, 0.06, abs(a.y + a.x * a.x * 1.1));
  float far = smoothstep(0.15, 0.09, abs(b.x)) * smoothstep(0.06, 0.02, abs(b.y - b.x * b.x * 1.1));
  float shine = near * 0.85 + far * 0.4;
  col = mix(col, vec3(1.0), shine * (1.0 - 0.6 * uPose.w));
  alpha = max(alpha, shine);
  // error: the film tears open, bright along the torn edge
  float tear = noise(s * 2.3 + vec3(0.0, t * 0.12, 3.0)) - 0.44;
  alpha *= mix(1.0, smoothstep(-0.01, 0.02, tear), uPose.y);
  float lip = uPose.y * exp(-abs(tear) * 34.0);
  col = mix(col, mix(uColorB, vec3(1.0), 0.5), lip);
  alpha = clamp(alpha + lip * 0.5, 0.0, 1.0) * body;
  vec3 outCol = max(col, 0.0);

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
    a: [0.42, 0.482, 0.816],
    b: [0.765, 0.714, 0.933],
    move: [0.12, 0, 0, 0],
    pose: [0.35, 0, 0.6, 0],
  },
  thinking: {
    a: [0.357, 0.486, 1],
    b: [1, 0.561, 0.863],
    move: [0.6, 0, 0, 0],
    pose: [0, 0, 0, 0],
  },
  streaming: {
    a: [0.071, 0.588, 0.878],
    b: [0.435, 0.961, 0.878],
    move: [0.9, 1, 0, 0],
    pose: [0, 0, 0, 0],
  },
  'tool-calling': {
    a: [0.941, 0.416, 0.122],
    b: [1, 0.827, 0.361],
    move: [0.5, 0, 1, 0],
    pose: [0.4, 0, 0, 0],
  },
  waiting: {
    a: [0.435, 0.541, 0.722],
    b: [0.788, 0.863, 0.961],
    move: [0.15, 0, 0, 1],
    pose: [0.3, 0, 1, 0],
  },
  done: {
    a: [0.082, 0.627, 0.376],
    b: [0.643, 0.969, 0.706],
    move: [0.35, 0, 0, 0],
    pose: [1, 0, 0, 0],
  },
  error: { a: [0.831, 0.125, 0.184], b: [1, 0.561, 0.4], move: [0.8, 0, 0, 0], pose: [0, 1, 0, 0] },
  cancelled: {
    a: [0.467, 0.478, 0.51],
    b: [0.714, 0.722, 0.749],
    move: [0.08, 0, 0, 0.4],
    pose: [0.8, 0, 0, 1],
  },
};

const flatten = ({ a, b, move, pose }: Look): number[] => [...a, ...b, ...move, ...pose];

/**
 * Soap Bubble: a clear bubble you can see the page through. Colour lives in the
 * film, which swirls, streams, tiles, drains, or tears with state.
 */
export class OrbuxSoapBubble extends ShaderElement {
  #now = flatten(LOOKS.thinking);

  protected fragmentSource(): string {
    return FRAG;
  }

  protected override fallbackBackground(): string {
    return 'background:radial-gradient(circle,transparent 48%,var(--orbux-color-2,#ff9de2) 62%,var(--orbux-color,#5b7cff) 69%,transparent 71%);';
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

if (typeof customElements !== 'undefined' && !customElements.get('orbux-soap-bubble')) {
  customElements.define('orbux-soap-bubble', OrbuxSoapBubble);
}

declare global {
  interface HTMLElementTagNameMap {
    'orbux-soap-bubble': OrbuxSoapBubble;
  }
}
