// Shared bloom: bright-pass -> separable gaussian blur (downsampled) ->
// composite over the original. Applied to any scene for the psychedelic glow.

import { FBO } from '../RenderTargets';
import { Program } from '../Program';
import { FullscreenTriangle, FULLSCREEN_VERT } from '../fullscreen';
import { GLSL_GRADE } from '../../shaders/lib/common';

const BRIGHT_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
uniform sampler2D uTex;
uniform float uThreshold;
void main(){
  vec3 c = texture(uTex, vUv).rgb;
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  float k = max(0.0, l - uThreshold) / max(l, 1e-4);
  frag = vec4(c * k, 1.0);
}
`;

const BLUR_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
uniform sampler2D uTex;
uniform vec2 uDir;       // texel-scaled direction
void main(){
  vec2 uv = vUv;
  // 9-tap gaussian
  float w[5];
  w[0]=0.227027; w[1]=0.1945946; w[2]=0.1216216; w[3]=0.054054; w[4]=0.016216;
  vec3 sum = texture(uTex, uv).rgb * w[0];
  for(int i=1;i<5;i++){
    sum += texture(uTex, uv + uDir*float(i)).rgb * w[i];
    sum += texture(uTex, uv - uDir*float(i)).rgb * w[i];
  }
  frag = vec4(sum, 1.0);
}
`;

const COMPOSITE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uAmount;
${GLSL_GRADE}
void main(){
  vec2 uv = vUv;
  vec3 scene = texture(uScene, uv).rgb;
  vec3 bloom = texture(uBloom, uv).rgb;
  vec3 col = scene + bloom * uAmount;
  frag = vec4(grade(col), 1.0);
}
`;

export class Bloom {
  private gl: WebGL2RenderingContext;
  private bright: Program;
  private blur: Program;
  private composite: Program;
  private tri: FullscreenTriangle;
  private fboA: FBO;
  private fboB: FBO;
  private width = 1;
  private height = 1;
  private scale = 0.5; // bloom buffers at half res

  constructor(gl: WebGL2RenderingContext, tri: FullscreenTriangle) {
    this.gl = gl;
    this.tri = tri;
    this.bright = new Program(gl, FULLSCREEN_VERT, BRIGHT_FRAG, 'bloom-bright');
    this.blur = new Program(gl, FULLSCREEN_VERT, BLUR_FRAG, 'bloom-blur');
    this.composite = new Program(gl, FULLSCREEN_VERT, COMPOSITE_FRAG, 'bloom-comp');
    this.fboA = new FBO(gl, 1, 1, 'rgba16f');
    this.fboB = new FBO(gl, 1, 1, 'rgba16f');
  }

  resize(w: number, h: number) {
    this.width = w;
    this.height = h;
    const bw = Math.max(1, Math.floor(w * this.scale));
    const bh = Math.max(1, Math.floor(h * this.scale));
    this.fboA.resize(bw, bh);
    this.fboB.resize(bw, bh);
  }

  /**
   * Composite `sceneTex` to the currently-bound framebuffer with bloom glow.
   * @param amount glow strength; <=0 means passthrough (still applies grade).
   */
  render(sceneTex: WebGLTexture, amount: number, target: () => void) {
    const gl = this.gl;
    gl.disable(gl.BLEND);

    if (amount > 0.001) {
      // Bright pass into A
      this.fboA.bind();
      this.bright.use();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      // Higher threshold so only genuine highlights bloom — mid-tone scenes
      // (kaleido/folding) stay crisp instead of washing out, while bright cores
      // (raymarch/flames) still glow.
      this.bright.i1('uTex', 0).f1('uThreshold', 0.75);
      this.tri.draw();

      // Horizontal blur A -> B
      const texelX = 1.0 / this.fboA.width;
      const texelY = 1.0 / this.fboA.height;
      this.fboB.bind();
      this.blur.use();
      this.fboA.bindTexture(0);
      this.blur.i1('uTex', 0).f2('uDir', texelX, 0);
      this.tri.draw();

      // Vertical blur B -> A
      this.fboA.bind();
      this.blur.use();
      this.fboB.bindTexture(0);
      this.blur.i1('uTex', 0).f2('uDir', 0, texelY);
      this.tri.draw();
    }

    // Composite to target
    target();
    this.composite.use();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    this.fboA.bindTexture(1);
    this.composite.i1('uScene', 0).i1('uBloom', 1).f1('uAmount', Math.max(0, amount));
    this.tri.draw();
  }

  dispose() {
    this.bright.dispose();
    this.blur.dispose();
    this.composite.dispose();
    this.fboA.dispose();
    this.fboB.dispose();
  }
}
