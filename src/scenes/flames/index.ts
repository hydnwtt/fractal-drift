// Fractal flames via the chaos game on the GPU.
//   1. Agents live in a NxN float texture (xy=position, z=color index).
//   2. Update pass advances every agent one IFS step (weighted transform pick
//      + nonlinear variation).
//   3. Splat pass draws agents as additive points into a float histogram.
//   4. The histogram decays slowly each frame so animation reads.
//   5. Tone map: log-density + gamma, color via the palette.

import type { FrameContext, ParamDescriptor, Scene, SceneId } from '../../engine/types';
import { Program } from '../../engine/Program';
import { FullscreenTriangle, FULLSCREEN_VERT } from '../../engine/fullscreen';
import { FBO, PingPong } from '../../engine/RenderTargets';
import { setPaletteUniforms } from '../../engine/uniforms';
import type { SceneEntry } from '../registry';
import { GLSL_CONST, GLSL_HASH, GLSL_PALETTE } from '../../shaders/lib/common';
import { FLAME_PRESETS, MAX_TRANSFORMS, packFlame } from './presets';

const AGENTS = 256; // 256x256 = 65,536 agents/frame

export const FLAME_PRESET_IDS = FLAME_PRESETS.map((p) => p.id);

const descriptors: ParamDescriptor[] = [
  {
    id: 'flamePreset',
    label: 'Flame',
    kind: 'enum',
    options: FLAME_PRESET_IDS,
    default: FLAME_PRESET_IDS[0],
    scenes: ['flames'],
    group: 'Flame',
  },
  { id: 'gamma', label: 'Gamma', kind: 'float', min: 1, max: 4, step: 0.01, default: 2.2, modulatable: true, scenes: ['flames'], group: 'Tone' },
  { id: 'brightness', label: 'Brightness', kind: 'float', min: 0.2, max: 4, step: 0.01, default: 1.4, modulatable: true, scenes: ['flames'], group: 'Tone' },
  { id: 'vibrancy', label: 'Vibrancy', kind: 'float', min: 0, max: 1, step: 0.01, default: 0.7, scenes: ['flames'], group: 'Tone' },
  { id: 'flameRotation', label: 'Rotation', kind: 'float', min: -2, max: 2, step: 0.001, default: 0.15, modulatable: true, scenes: ['flames'], group: 'Motion' },
  { id: 'decay', label: 'Trail decay', kind: 'float', min: 0.8, max: 0.999, step: 0.001, default: 0.94, scenes: ['flames'], group: 'Motion' },
  { id: 'flameZoom', label: 'Zoom', kind: 'float', min: 0.3, max: 3, step: 0.01, default: 1.1, modulatable: true, scenes: ['flames'], group: 'View' },
];

const VAR_GLSL = /* glsl */ `
vec2 applyVar(int t, vec2 p, float rnd){
  float r2 = dot(p,p);
  float r = sqrt(r2);
  float theta = atan(p.x, p.y);
  if(t==0) return p;                                  // linear
  if(t==1) return vec2(sin(p.x), sin(p.y));           // sinusoidal
  if(t==2) return p / max(r2, 1e-6);                  // spherical
  if(t==3) return vec2(p.x*sin(r2)-p.y*cos(r2), p.x*cos(r2)+p.y*sin(r2)); // swirl
  if(t==4) return (1.0/max(r,1e-6))*vec2((p.x-p.y)*(p.x+p.y), 2.0*p.x*p.y); // horseshoe
  if(t==5) return vec2(theta/PI, r-1.0);              // polar
  if(t==6) return r*vec2(sin(theta+r), cos(theta-r)); // handkerchief
  if(t==7) return (theta/PI)*vec2(sin(PI*r), cos(PI*r)); // disc
  if(t==8){ float o = rnd<0.5?0.0:PI; return sqrt(r)*vec2(cos(theta*0.5+o), sin(theta*0.5+o)); } // julia
  if(t==9){ float p1=3.0; float k=floor(p1*rnd); float a=(theta+TAU*k)/p1; return pow(r,1.0/p1)*vec2(cos(a),sin(a)); } // julian
  if(t==10) return (4.0/(r2+4.0))*p;                  // bubble
  if(t==11){ float a=rnd*TAU; float rr=fract(rnd*43.0); return rr*vec2(cos(a),sin(a)); } // blur
  return p;
}
`;

const UPDATE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${GLSL_CONST}
${GLSL_HASH}
uniform sampler2D uPos;
uniform int uNumT;
uniform vec3 uT1[${MAX_TRANSFORMS}];   // (a,b,e)
uniform vec3 uT2[${MAX_TRANSFORMS}];   // (c,d,f)
uniform int uVarType[${MAX_TRANSFORMS}];
uniform float uColor[${MAX_TRANSFORMS}];
uniform float uCum[${MAX_TRANSFORMS}];
uniform float uFrame;
${VAR_GLSL}
void main(){
  vec4 st = texture(uPos, vUv);
  vec2 p = st.xy;
  float cidx = st.z;

  float seed = dot(vUv, vec2(12.9898, 78.233)) + uFrame*0.013;
  float pick = hash11(seed);
  float r1 = hash11(seed*1.7 + 3.1);

  int sel = 0;
  for(int i=0;i<${MAX_TRANSFORMS};i++){
    if(i >= uNumT) break;
    if(pick <= uCum[i]){ sel = i; break; }
  }

  vec3 m1 = uT1[sel]; vec3 m2 = uT2[sel];
  vec2 ap = vec2(m1.x*p.x + m1.y*p.y + m1.z, m2.x*p.x + m2.y*p.y + m2.z);
  vec2 np = applyVar(uVarType[sel], ap, r1);

  // blend color index toward this transform's color (standard flame coloring)
  cidx = (cidx + uColor[sel]) * 0.5;

  // keep bounded
  if(any(isnan(np)) || any(isinf(np)) || dot(np,np) > 1e6){
    np = vec2(hash11(seed+9.0)*2.0-1.0, hash11(seed+17.0)*2.0-1.0);
  }
  frag = vec4(np, cidx, 1.0);
}
`;

const SPLAT_VERT = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uPos;
uniform int uN;
uniform float uZoom;
uniform float uRot;
${GLSL_CONST}
${GLSL_PALETTE}
out vec3 vColor;
void main(){
  int id = gl_VertexID;
  ivec2 uv = ivec2(id % uN, id / uN);
  vec4 st = texelFetch(uPos, uv, 0);
  vec2 p = st.xy;
  // rotate + zoom into clip space
  float c = cos(uRot), s = sin(uRot);
  p = mat2(c,-s,s,c) * p;
  p *= uZoom * 0.35;
  gl_Position = vec4(p, 0.0, 1.0);
  gl_PointSize = 1.0;
  vColor = palette(st.z);
}
`;

const SPLAT_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 frag;
void main(){
  frag = vec4(vColor, 1.0);   // additive: rgb=color, a=hit count
}
`;

const DECAY_FRAG = /* glsl */ `#version 300 es
precision highp float;
out vec4 frag;
uniform float uDecay;
void main(){ frag = vec4(uDecay); }
`;

const TONE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${GLSL_CONST}
uniform sampler2D uAccum;
uniform float uGamma;
uniform float uBrightness;
uniform float uVibrancy;
void main(){
  vec4 a = texture(uAccum, vUv);
  float density = a.a;
  if(density < 1e-4){ frag = vec4(0.0,0.0,0.0,1.0); return; }
  vec3 color = a.rgb / density;             // average color
  float ld = log(1.0 + density) ;
  float norm = ld / (ld + 1.0);             // soft normalize
  float bright = pow(norm, 1.0/uGamma) * uBrightness;
  // vibrancy: mix per-channel gamma
  vec3 col = color * bright;
  col = mix(vec3(dot(col, vec3(0.299,0.587,0.114))), col, 0.5 + uVibrancy*0.8);
  frag = vec4(col, 1.0);
}
`;

const SEED_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${GLSL_HASH}
void main(){
  vec2 p = vec2(hash12(vUv*31.0), hash12(vUv*57.0+2.0))*2.0 - 1.0;
  frag = vec4(p, hash12(vUv*91.0), 1.0);
}
`;

class FlamesScene implements Scene {
  id: SceneId = 'flames';
  label = 'Flames';
  passes: 'accumulate' = 'accumulate';
  params = descriptors;
  description =
    'Fractal flames rendered by the chaos game — weighted affine IFS + nonlinear variations, log-density tone-mapped. Pick a preset or mutate.';

  private gl: WebGL2RenderingContext;
  private tri: FullscreenTriangle;
  private emptyVao: WebGLVertexArrayObject;
  private seedProg: Program;
  private updateProg: Program;
  private splatProg: Program;
  private decayProg: Program;
  private toneProg: Program;
  private pos: PingPong;
  private accum: FBO;
  private seeded = false;
  private accW = 1;
  private accH = 1;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.tri = new FullscreenTriangle(gl);
    this.emptyVao = gl.createVertexArray()!;
    this.seedProg = new Program(gl, FULLSCREEN_VERT, SEED_FRAG, 'flame-seed');
    this.updateProg = new Program(gl, FULLSCREEN_VERT, UPDATE_FRAG, 'flame-update');
    this.splatProg = new Program(gl, SPLAT_VERT, SPLAT_FRAG, 'flame-splat');
    this.decayProg = new Program(gl, FULLSCREEN_VERT, DECAY_FRAG, 'flame-decay');
    this.toneProg = new Program(gl, FULLSCREEN_VERT, TONE_FRAG, 'flame-tone');
    this.pos = new PingPong(gl, AGENTS, AGENTS, 'rgba32f');
    this.accum = new FBO(gl, 1, 1, 'rgba32f');
  }

  init() {}

  resize(w: number, h: number) {
    this.accW = Math.max(2, w);
    this.accH = Math.max(2, h);
    this.accum.resize(this.accW, this.accH);
  }

  private seed() {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    for (const fbo of [this.pos.read, this.pos.write]) {
      fbo.bind();
      this.seedProg.use();
      this.tri.draw();
    }
    // clear accumulation
    this.accum.bind();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.seeded = true;
  }

  render(ctx: FrameContext) {
    const gl = ctx.gl;
    if (!this.seeded) this.seed();

    const num = (id: string, f: number) =>
      typeof ctx.params[id] === 'number' ? (ctx.params[id] as number) : f;
    const presetId = String(ctx.params['flamePreset'] ?? FLAME_PRESET_IDS[0]);
    const preset = FLAME_PRESETS.find((p) => p.id === presetId) ?? FLAME_PRESETS[0];
    const packed = packFlame(preset);

    // 1. Decay accumulation once per frame (multiplicative blend) so trails fade.
    this.accum.bind();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.DST_COLOR, gl.ZERO);
    this.decayProg.use().f1('uDecay', num('decay', 0.94));
    this.tri.draw();

    // 2. Run several chaos-game iterations per frame so agents settle onto the
    //    attractor and accumulate density (one step/frame just looks like noise).
    const rot = num('flameRotation', 0.15) * ctx.time;
    const zoom = num('flameZoom', 1.1);
    const ITERS = 14;
    const u1 = gl.getUniformLocation(this.updateProg.program, 'uT1');
    const u2 = gl.getUniformLocation(this.updateProg.program, 'uT2');
    const uv = gl.getUniformLocation(this.updateProg.program, 'uVarType');
    const uc = gl.getUniformLocation(this.updateProg.program, 'uColor');
    const ucum = gl.getUniformLocation(this.updateProg.program, 'uCum');
    for (let it = 0; it < ITERS; it++) {
      // advance agents
      gl.disable(gl.BLEND);
      this.pos.write.bind();
      const up = this.updateProg.use();
      this.pos.read.bindTexture(0);
      up.i1('uPos', 0).i1('uNumT', packed.n).f1('uFrame', ctx.frame * ITERS + it);
      gl.uniform3fv(u1, packed.t1);
      gl.uniform3fv(u2, packed.t2);
      gl.uniform1iv(uv, packed.varType);
      gl.uniform1fv(uc, packed.color);
      gl.uniform1fv(ucum, packed.cumWeight);
      this.tri.draw();
      this.pos.swap();

      // splat agents additively into the histogram
      this.accum.bind();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const sp = this.splatProg.use();
      this.pos.read.bindTexture(0);
      sp.i1('uPos', 0).i1('uN', AGENTS).f1('uZoom', zoom).f1('uRot', rot);
      setPaletteUniforms(sp, ctx);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.POINTS, 0, AGENTS * AGENTS);
      gl.bindVertexArray(null);
    }
    gl.disable(gl.BLEND);

    // 4. Tone map into the renderer's target FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, ctx.targetFbo);
    gl.viewport(0, 0, ctx.width, ctx.height);
    const tp = this.toneProg.use();
    this.accum.bindTexture(0);
    tp.i1('uAccum', 0)
      .f1('uGamma', num('gamma', 2.2))
      .f1('uBrightness', num('brightness', 1.4))
      .f1('uVibrancy', num('vibrancy', 0.7));
    this.tri.draw();
  }

  dispose() {
    this.tri.dispose();
    this.gl.deleteVertexArray(this.emptyVao);
    this.seedProg.dispose();
    this.updateProg.dispose();
    this.splatProg.dispose();
    this.decayProg.dispose();
    this.toneProg.dispose();
    this.pos.dispose();
    this.accum.dispose();
  }
}

export const flamesEntry: SceneEntry = {
  id: 'flames',
  label: 'Flames',
  description:
    'Fractal flames rendered by the chaos game — weighted affine IFS + nonlinear variations, log-density tone-mapped.',
  passes: 'accumulate',
  descriptors,
  create: (gl) => new FlamesScene(gl),
};
