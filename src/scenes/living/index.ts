// Living textures: ping-pong feedback simulations colorized through the palette.
// Gray-Scott reaction-diffusion (Turing patterns) + curl-noise dye advection.

import type { FrameContext, ParamDescriptor, Scene, SceneId } from '../../engine/types';
import { Program } from '../../engine/Program';
import { FullscreenTriangle, FULLSCREEN_VERT } from '../../engine/fullscreen';
import { PingPong } from '../../engine/RenderTargets';
import { setPaletteUniforms } from '../../engine/uniforms';
import type { SceneEntry } from '../registry';
import {
  GLSL_CONST,
  GLSL_PALETTE,
  GLSL_HASH,
  GLSL_NOISE,
} from '../../shaders/lib/common';

export const LIVING_KINDS = ['grayScott', 'curlFlow'];

const descriptors: ParamDescriptor[] = [
  {
    id: 'livingKind',
    label: 'Kind',
    kind: 'enum',
    options: LIVING_KINDS,
    default: 'grayScott',
    scenes: ['living'],
    group: 'Sim',
  },
  { id: 'feed', label: 'Feed', kind: 'float', min: 0.01, max: 0.08, step: 0.0001, default: 0.0545, modulatable: true, scenes: ['living'], group: 'Gray-Scott' },
  { id: 'kill', label: 'Kill', kind: 'float', min: 0.04, max: 0.07, step: 0.0001, default: 0.062, modulatable: true, scenes: ['living'], group: 'Gray-Scott' },
  { id: 'dA', label: 'Diffuse A', kind: 'float', min: 0.5, max: 1.2, step: 0.001, default: 1.0, scenes: ['living'], group: 'Gray-Scott' },
  { id: 'dB', label: 'Diffuse B', kind: 'float', min: 0.2, max: 0.7, step: 0.001, default: 0.5, scenes: ['living'], group: 'Gray-Scott' },
  { id: 'flowScale', label: 'Flow scale', kind: 'float', min: 0.5, max: 6, step: 0.01, default: 2.5, modulatable: true, scenes: ['living'], group: 'Flow' },
  { id: 'flowSpeed', label: 'Flow speed', kind: 'float', min: 0, max: 3, step: 0.01, default: 1, modulatable: true, scenes: ['living'], group: 'Flow' },
  { id: 'dissipation', label: 'Dissipation', kind: 'float', min: 0.9, max: 1.0, step: 0.001, default: 0.992, scenes: ['living'], group: 'Flow' },
  { id: 'recolor', label: 'Recolor', kind: 'float', min: 0, max: 1, step: 0.01, default: 0.7, modulatable: true, scenes: ['living'], group: 'Color' },
  { id: 'livingSeed', label: 'Seed', kind: 'float', min: 0, max: 100, step: 1, default: 1, scenes: ['living'], group: 'Sim' },
];

const SEED_FRAG_FULL = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${GLSL_CONST}
${GLSL_HASH}
${GLSL_NOISE}
uniform float uSeed;
uniform int uKind;
float fbmSeed(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<4;i++){ v+=a*vnoise(p); p=p*2.0+1.3; a*=0.5;} return v; }
void main(){
  vec2 uv = vUv;
  if(uKind == 0){
    // Gray-Scott: U=1 everywhere, V seeded in noisy blobs
    float v = 0.0;
    float n = fbmSeed(uv*8.0 + uSeed*13.7);
    if(n > 0.62) v = 0.6;
    frag = vec4(1.0, v, 0.0, 1.0);
  } else {
    // Flow: random dye field
    vec3 c = vec3(hash12(uv*123.0+uSeed), hash12(uv*321.0+uSeed*2.0), hash12(uv*213.0+uSeed*3.0));
    frag = vec4(c, 1.0);
  }
}
`;

const SIM_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${GLSL_CONST}
${GLSL_HASH}
${GLSL_NOISE}
uniform sampler2D uState;
uniform vec2 uTexel;
uniform int uKind;
uniform float uFeed, uKill, uDA, uDB;
uniform float uFlowScale, uFlowSpeed, uDissipation, uTime;

vec2 curl(vec2 p){
  float e = 0.01;
  float n1 = vnoise(p + vec2(0.0, e));
  float n2 = vnoise(p - vec2(0.0, e));
  float n3 = vnoise(p + vec2(e, 0.0));
  float n4 = vnoise(p - vec2(e, 0.0));
  return vec2((n1-n2), -(n3-n4)) / (2.0*e);
}

void main(){
  if(uKind == 0){
    // Gray-Scott
    vec2 s = texture(uState, vUv).xy;
    vec2 lap = vec2(0.0);
    lap += texture(uState, vUv + vec2(uTexel.x,0)).xy;
    lap += texture(uState, vUv - vec2(uTexel.x,0)).xy;
    lap += texture(uState, vUv + vec2(0,uTexel.y)).xy;
    lap += texture(uState, vUv - vec2(0,uTexel.y)).xy;
    lap += 0.5*texture(uState, vUv + uTexel).xy;
    lap += 0.5*texture(uState, vUv - uTexel).xy;
    lap += 0.5*texture(uState, vUv + vec2(uTexel.x,-uTexel.y)).xy;
    lap += 0.5*texture(uState, vUv + vec2(-uTexel.x,uTexel.y)).xy;
    lap -= 6.0*s;
    float u = s.x, v = s.y;
    float uvv = u*v*v;
    float du = uDA*lap.x - uvv + uFeed*(1.0-u);
    float dv = uDB*lap.y + uvv - (uFeed+uKill)*v;
    vec2 ns = s + vec2(du, dv);
    frag = vec4(clamp(ns, 0.0, 1.0), 0.0, 1.0);
  } else {
    // curl-noise advection of dye
    vec2 vel = curl(vUv*uFlowScale + uTime*0.05*uFlowSpeed) * 0.0025 * uFlowSpeed;
    vec3 prev = texture(uState, vUv - vel).rgb;
    prev *= uDissipation;
    // gentle injection from a moving noise source
    float inj = smoothstep(0.7, 1.0, vnoise(vUv*6.0 + uTime*0.2));
    vec3 add = vec3(0.5+0.5*sin(uTime+vUv.x*6.0), 0.5+0.5*sin(uTime*1.3+vUv.y*6.0), 0.5+0.5*cos(uTime*0.7));
    prev += add * inj * 0.03;
    frag = vec4(prev, 1.0);
  }
}
`;

const COLOR_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${GLSL_CONST}
${GLSL_PALETTE}
uniform sampler2D uState;
uniform int uKind;
uniform float uRecolor;
uniform float uTime;
uniform vec2 uTexel;
void main(){
  vec3 col;
  if(uKind == 0){
    float vc = texture(uState, vUv).y;
    // Low-pass V so islands read as solid glowing regions rather than a dense
    // tangle of thin concentric lines; keep the sharp ridges as a subtle
    // highlight on top so the reaction-diffusion structure still shows.
    vec2 tx = uTexel;
    float vb = (
      texture(uState, vUv + vec2(tx.x,0)).y + texture(uState, vUv - vec2(tx.x,0)).y +
      texture(uState, vUv + vec2(0,tx.y)).y + texture(uState, vUv - vec2(0,tx.y)).y +
      texture(uState, vUv + tx).y + texture(uState, vUv - tx).y +
      texture(uState, vUv + vec2(tx.x,-tx.y)).y + texture(uState, vUv + vec2(-tx.x,tx.y)).y
    ) * 0.125;
    float vs = mix(vc, vb, 0.7);
    // Keep color in a coherent band that drifts with time (no full-palette cycling).
    float t = 0.12 + vs * 0.45 + uTime * 0.04;
    col = palette(t);
    float island = smoothstep(0.05, 0.32, vs);
    col *= 0.2 + island * 1.0;
    // subtle ridge sheen from the high-frequency component
    float ridge = smoothstep(0.04, 0.18, abs(vc - vb));
    col += palette(t + 0.12) * ridge * 0.35;
  } else {
    vec3 dye = texture(uState, vUv).rgb;
    float lum = dot(dye, vec3(0.299,0.587,0.114));
    col = mix(dye, palette(lum*2.0 + uTime*0.04), uRecolor);
  }
  frag = vec4(col, 1.0);
}
`;

class LivingScene implements Scene {
  id: SceneId = 'living';
  label = 'Living';
  passes: 'feedback' = 'feedback';
  params = descriptors;
  description =
    'Feedback simulations — Gray-Scott reaction-diffusion and curl-noise dye flow — recolored through the palette.';

  private gl: WebGL2RenderingContext;
  private tri: FullscreenTriangle;
  private seedProg: Program;
  private simProg: Program;
  private colorProg: Program;
  private pp: PingPong;
  private simW = 1;
  private simH = 1;
  private seeded = false;
  private lastSeed = -1;
  private lastKind = -1;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.tri = new FullscreenTriangle(gl);
    this.seedProg = new Program(gl, FULLSCREEN_VERT, SEED_FRAG_FULL, 'living-seed');
    this.simProg = new Program(gl, FULLSCREEN_VERT, SIM_FRAG, 'living-sim');
    this.colorProg = new Program(gl, FULLSCREEN_VERT, COLOR_FRAG, 'living-color');
    this.pp = new PingPong(gl, 1, 1, 'rgba16f');
  }

  init() {}

  resize(w: number, h: number) {
    // Cap simulation resolution: lower res = bolder pattern features on screen
    // (the linear upscale also smooths the thin ridges, avoiding moire).
    const cap = 420;
    const scale = Math.min(1, cap / Math.max(w, h));
    this.simW = Math.max(2, Math.floor(w * scale));
    this.simH = Math.max(2, Math.floor(h * scale));
    this.pp.resize(this.simW, this.simH);
    this.seeded = false;
  }

  private seed(kind: number, seed: number) {
    const gl = this.gl;
    for (const fbo of [this.pp.read, this.pp.write]) {
      fbo.bind();
      this.seedProg.use().f1('uSeed', seed).i1('uKind', kind);
      this.tri.draw();
    }
    this.seeded = true;
    this.lastSeed = seed;
    this.lastKind = kind;
  }

  render(ctx: FrameContext) {
    const gl = ctx.gl;
    const kind = LIVING_KINDS.indexOf(String(ctx.params['livingKind'] ?? 'grayScott'));
    const seedVal = typeof ctx.params['livingSeed'] === 'number' ? (ctx.params['livingSeed'] as number) : 1;

    if (!this.seeded || seedVal !== this.lastSeed || kind !== this.lastKind) {
      this.seed(kind, seedVal);
    }

    gl.disable(gl.BLEND);

    // Sim steps (multiple per frame for Gray-Scott to evolve faster).
    const steps = kind === 0 ? 8 : 2;
    const num = (id: string, f: number) =>
      typeof ctx.params[id] === 'number' ? (ctx.params[id] as number) : f;
    for (let i = 0; i < steps; i++) {
      this.pp.write.bind();
      const p = this.simProg.use();
      this.pp.read.bindTexture(0);
      p.i1('uState', 0)
        .f2('uTexel', 1 / this.simW, 1 / this.simH)
        .i1('uKind', kind)
        .f1('uFeed', num('feed', 0.037))
        .f1('uKill', num('kill', 0.06))
        .f1('uDA', num('dA', 1))
        .f1('uDB', num('dB', 0.5))
        .f1('uFlowScale', num('flowScale', 2.5))
        .f1('uFlowSpeed', num('flowSpeed', 1))
        .f1('uDissipation', num('dissipation', 0.992))
        .f1('uTime', ctx.time);
      this.tri.draw();
      this.pp.swap();
    }

    // Colorize into the renderer's target FBO (restoring it after our own passes).
    gl.bindFramebuffer(gl.FRAMEBUFFER, ctx.targetFbo);
    gl.viewport(0, 0, ctx.width, ctx.height);
    const p = this.colorProg.use();
    this.pp.read.bindTexture(0);
    p.i1('uState', 0)
      .i1('uKind', kind)
      .f1('uRecolor', num('recolor', 0.7))
      .f1('uTime', ctx.time)
      .f2('uTexel', 1 / this.simW, 1 / this.simH);
    setPaletteUniforms(p, ctx);
    this.tri.draw();
  }

  dispose() {
    this.tri.dispose();
    this.seedProg.dispose();
    this.simProg.dispose();
    this.colorProg.dispose();
    this.pp.dispose();
  }
}

export const livingEntry: SceneEntry = {
  id: 'living',
  label: 'Living',
  description:
    'Feedback simulations — Gray-Scott reaction-diffusion and curl-noise dye flow — recolored through the palette.',
  passes: 'feedback',
  descriptors,
  create: (gl) => new LivingScene(gl),
};
