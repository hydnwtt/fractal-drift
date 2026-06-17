// A single oversized triangle covering the viewport — cheaper than a quad and
// avoids the diagonal seam. The vertex shader derives uv from gl_VertexID, so
// no attribute buffers are needed; we just bind an empty VAO and draw 3 verts.

export const FULLSCREEN_VERT = /* glsl */ `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  // gl_VertexID 0,1,2 -> ( -1,-1 ), ( 3,-1 ), ( -1,3 )
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p; // 0..2 range; in-shader we map to 0..1 / -1..1 as needed
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export class FullscreenTriangle {
  private vao: WebGLVertexArrayObject | null;
  constructor(private gl: WebGL2RenderingContext) {
    this.vao = gl.createVertexArray();
  }
  draw() {
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
    this.gl.bindVertexArray(null);
  }
  dispose() {
    this.gl.deleteVertexArray(this.vao);
  }
}
