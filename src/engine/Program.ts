// Shader program wrapper: compile/link with friendly errors + a uniform
// location cache so per-frame uniform sets are cheap.

export class Program {
  readonly gl: WebGL2RenderingContext;
  readonly program: WebGLProgram;
  private uniformLoc = new Map<string, WebGLUniformLocation | null>();

  constructor(gl: WebGL2RenderingContext, vertSrc: string, fragSrc: string, label = 'program') {
    this.gl = gl;
    const vert = compileShader(gl, gl.VERTEX_SHADER, vertSrc, `${label}.vert`);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc, `${label}.frag`);
    const program = gl.createProgram();
    if (!program) throw new Error('Failed to create program');
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(`Link error in ${label}: ${log}`);
    }
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    this.program = program;
  }

  use() {
    this.gl.useProgram(this.program);
    return this;
  }

  private loc(name: string): WebGLUniformLocation | null {
    let l = this.uniformLoc.get(name);
    if (l === undefined) {
      l = this.gl.getUniformLocation(this.program, name);
      this.uniformLoc.set(name, l);
    }
    return l;
  }

  f1(name: string, v: number) {
    this.gl.uniform1f(this.loc(name), v);
    return this;
  }
  i1(name: string, v: number) {
    this.gl.uniform1i(this.loc(name), v);
    return this;
  }
  f2(name: string, x: number, y: number) {
    this.gl.uniform2f(this.loc(name), x, y);
    return this;
  }
  f3(name: string, x: number, y: number, z: number) {
    this.gl.uniform3f(this.loc(name), x, y, z);
    return this;
  }
  f4(name: string, x: number, y: number, z: number, w: number) {
    this.gl.uniform4f(this.loc(name), x, y, z, w);
    return this;
  }
  vec3(name: string, v: [number, number, number]) {
    this.gl.uniform3f(this.loc(name), v[0], v[1], v[2]);
    return this;
  }

  dispose() {
    this.gl.deleteProgram(this.program);
  }
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  src: string,
  label: string,
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to create shader');
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? '';
    const annotated = annotate(src, log);
    gl.deleteShader(shader);
    throw new Error(`Compile error in ${label}:\n${log}\n${annotated}`);
  }
  return shader;
}

// Print the offending line(s) for easier shader debugging.
function annotate(src: string, log: string): string {
  const lines = src.split('\n');
  const m = /(\d+):(\d+)/.exec(log);
  if (!m) return '';
  const ln = parseInt(m[2], 10);
  const from = Math.max(0, ln - 3);
  const to = Math.min(lines.length, ln + 2);
  return lines
    .slice(from, to)
    .map((l, i) => `${from + i + 1}${from + i + 1 === ln ? ' >>' : '   '} ${l}`)
    .join('\n');
}
