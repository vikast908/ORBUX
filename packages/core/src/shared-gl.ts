/**
 * One WebGL context for every shader loader on the page.
 *
 * Browsers keep only about 16 contexts alive and silently drop the oldest, so a
 * context per loader breaks any page that shows more. Loaders draw here in turn and
 * copy the result to their own canvas. Loaders with the same shader share a program.
 */

/** A compiled shader, or one on its way. `program` is null until it can be used. */
export interface SharedProgram {
  program: WebGLProgram | null;
  failed: boolean;
  uniforms: Map<string, WebGLUniformLocation | null>;
}

interface Entry extends SharedProgram {
  source: string;
  pending: { program: WebGLProgram; shaders: WebGLShader[] } | null;
  listeners: Set<() => void>;
}

const VERT = /* glsl */ `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

export class SharedGl {
  readonly #canvas: HTMLCanvasElement;
  readonly gl: WebGLRenderingContext;
  readonly #entries = new Map<string, Entry>();
  #parallel: KHR_parallel_shader_compile | null = null;
  #pollTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
    this.#canvas = canvas;
    this.gl = gl;
    this.#configure();
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      clearTimeout(this.#pollTimer);
      this.#pollTimer = undefined;
      for (const entry of this.#entries.values()) {
        entry.program = null;
        entry.pending = null;
        entry.uniforms.clear();
        notify(entry);
      }
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.#configure();
      for (const entry of this.#entries.values()) if (!entry.failed) this.#start(entry);
      this.#poll();
    });
  }

  /** Calls `onChange` now if the program is ready, and whenever it is lost or rebuilt. */
  use(source: string, onChange: () => void): { shared: SharedProgram; release: () => void } {
    let entry = this.#entries.get(source);
    if (!entry) {
      entry = {
        source,
        program: null,
        failed: false,
        uniforms: new Map(),
        pending: null,
        listeners: new Set(),
      };
      this.#entries.set(source, entry);
      if (!this.gl.isContextLost()) this.#start(entry);
    }
    const { listeners } = entry;
    listeners.add(onChange);
    return { shared: entry, release: () => listeners.delete(onChange) };
  }

  /** Check on programs that are still compiling. */
  #poll(): void {
    clearTimeout(this.#pollTimer);
    this.#pollTimer = undefined;
    let waiting = false;
    for (const entry of this.#entries.values()) {
      if (entry.pending && !this.#finish(entry)) waiting = true;
    }
    if (waiting) this.#pollTimer = setTimeout(() => this.#poll(), 16);
  }

  /** Draw one frame of `width` by `height` and copy it onto `target`. */
  draw(target: CanvasRenderingContext2D, width: number, height: number, paint: () => void): void {
    const { gl } = this;
    const canvas = this.#canvas;
    // Only ever grows: reallocating for every loader would cost more than the space.
    if (canvas.width < width) canvas.width = width;
    if (canvas.height < height) canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    paint();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    target.clearRect(0, 0, width, height);
    // WebGL's origin is the bottom left corner.
    const top = canvas.height - height;
    target.drawImage(canvas, 0, top, width, height, 0, 0, width, height);
  }

  #configure(): void {
    const { gl } = this;
    this.#parallel = gl.getExtension('KHR_parallel_shader_compile');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // A single fullscreen triangle needs no blending. Writing the fragment's straight
    // (non-premultiplied) alpha directly is what premultipliedAlpha:false expects;
    // blending into the transparent clear color would rim every soft edge.
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
  }

  /** Start compiling without asking for the result, which would block the page. */
  #start(entry: Entry): void {
    const { gl } = this;
    const program = gl.createProgram();
    if (!program) {
      entry.failed = true;
      return;
    }
    const shaders: WebGLShader[] = [];
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, entry.source],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) continue;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      shaders.push(shader);
    }
    // Every program reads the one shared vertex buffer.
    gl.bindAttribLocation(program, 0, 'position');
    gl.linkProgram(program);
    entry.pending = { program, shaders };
    // A browser that cannot compile in the background, or already has, is ready now.
    if (!this.#finish(entry)) this.#pollTimer ??= setTimeout(() => this.#poll(), 16);
  }

  /** Returns false while the browser is still compiling. */
  #finish(entry: Entry): boolean {
    const { gl } = this;
    const { pending } = entry;
    if (!pending || gl.isContextLost()) return true;
    const { program, shaders } = pending;
    const parallel = this.#parallel;
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false;
    entry.pending = null;
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
      entry.program = program;
    } else if (!gl.isContextLost()) {
      const logs = shaders.map((shader) => gl.getShaderInfoLog(shader));
      console.warn('[orbux shader]', gl.getProgramInfoLog(program), ...logs);
      gl.deleteProgram(program);
      entry.failed = true;
    }
    for (const shader of shaders) gl.deleteShader(shader);
    notify(entry);
    return true;
  }
}

function notify(entry: Entry): void {
  for (const listener of [...entry.listeners]) listener();
}

let shared: SharedGl | null | undefined;

/** The page's shared context, or null when WebGL is unavailable. */
export function sharedGl(): SharedGl | null {
  if (shared === undefined) shared = createGl();
  return shared;
}

/** A context of its own, for a loader that keeps GL state between frames. */
export function createGl(): SharedGl | null {
  const canvas = document.createElement('canvas');
  const options: WebGLContextAttributes = {
    alpha: true,
    premultipliedAlpha: false,
    // The only geometry covers the whole canvas, so there are no edges to smooth.
    antialias: false,
  };
  const gl = (canvas.getContext('webgl', options) ??
    canvas.getContext('experimental-webgl', options)) as WebGLRenderingContext | null;
  return gl ? new SharedGl(canvas, gl) : null;
}
