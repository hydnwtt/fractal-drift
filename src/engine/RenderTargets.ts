// Float framebuffer helpers + ping-pong for feedback/accumulate scenes.

export type FBOFormat = 'rgba16f' | 'rgba32f' | 'rgba8';

export class FBO {
  readonly gl: WebGL2RenderingContext;
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  width: number;
  height: number;
  format: FBOFormat;

  constructor(gl: WebGL2RenderingContext, w: number, h: number, format: FBOFormat = 'rgba16f') {
    this.gl = gl;
    this.width = Math.max(1, w | 0);
    this.height = Math.max(1, h | 0);
    this.format = format;
    this.tex = gl.createTexture()!;
    this.fbo = gl.createFramebuffer()!;
    this.allocate();
  }

  private internalFormat() {
    const gl = this.gl;
    switch (this.format) {
      case 'rgba32f':
        return gl.RGBA32F;
      case 'rgba8':
        return gl.RGBA8;
      default:
        return gl.RGBA16F;
    }
  }

  private allocate() {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    const type =
      this.format === 'rgba8' ? gl.UNSIGNED_BYTE : gl.FLOAT;
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      this.internalFormat(),
      this.width,
      this.height,
      0,
      gl.RGBA,
      type,
      null,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  resize(w: number, h: number) {
    if (w === this.width && h === this.height) return;
    this.width = Math.max(1, w | 0);
    this.height = Math.max(1, h | 0);
    this.allocate();
  }

  bind() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.width, this.height);
  }

  bindTexture(unit: number) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
  }

  setWrap(repeat: boolean) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    const m = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, m);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, m);
  }

  dispose() {
    this.gl.deleteTexture(this.tex);
    this.gl.deleteFramebuffer(this.fbo);
  }
}

export class PingPong {
  a: FBO;
  b: FBO;
  constructor(gl: WebGL2RenderingContext, w: number, h: number, format: FBOFormat = 'rgba16f') {
    this.a = new FBO(gl, w, h, format);
    this.b = new FBO(gl, w, h, format);
  }
  get read() {
    return this.a;
  }
  get write() {
    return this.b;
  }
  swap() {
    const t = this.a;
    this.a = this.b;
    this.b = t;
  }
  resize(w: number, h: number) {
    this.a.resize(w, h);
    this.b.resize(w, h);
  }
  dispose() {
    this.a.dispose();
    this.b.dispose();
  }
}
