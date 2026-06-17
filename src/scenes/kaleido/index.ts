// Kaleidoscope: radial mirror fold + log-polar infinite zoom. Procedural
// 5-octave domain-warped FBM, or sample a user media texture (image/video/cam).
// Appendix A: fold a=abs(mod(a,2pi/seg)-pi/seg); lr=log(r)-time*zoom*0.35;
// nested warp FBM in (a*4, lr*1.3); membranes pow(max(0,w-0.55),2)*1.3.

import type { FrameContext, ParamDescriptor } from '../../engine/types';
import { singlePassEntry } from '../../engine/SinglePassScene';
import { Program } from '../../engine/Program';
import {
  GLSL_CONST,
  GLSL_SCENE_UNIFORMS,
  GLSL_SCREEN,
  GLSL_PALETTE,
  GLSL_HASH,
  GLSL_NOISE,
  GLSL_FBM,
} from '../../shaders/lib/common';
import { enumIndex, num, vec2 } from '../../engine/uniforms';

export const KALEIDO_SOURCES = ['procedural', 'image', 'video', 'camera'];

export const kaleidoDescriptors: ParamDescriptor[] = [
  {
    id: 'source',
    label: 'Source',
    kind: 'enum',
    options: KALEIDO_SOURCES,
    default: 'procedural',
    scenes: ['kaleido', 'tunnel'],
    group: 'Source',
  },
  {
    id: 'symmetry',
    label: 'Symmetry',
    kind: 'int',
    min: 2,
    max: 24,
    step: 2,
    default: 8,
    modulatable: true,
    scenes: ['kaleido', 'tunnel'],
    group: 'Shape',
  },
  {
    id: 'zoomSpeed',
    label: 'Zoom speed',
    kind: 'float',
    min: -2,
    max: 2,
    step: 0.01,
    default: 0.6,
    modulatable: true,
    scenes: ['kaleido'],
    group: 'Motion',
  },
  {
    id: 'warp',
    label: 'Warp',
    kind: 'float',
    min: 0,
    max: 2,
    step: 0.01,
    default: 0.8,
    modulatable: true,
    scenes: ['kaleido', 'tunnel'],
    group: 'Shape',
  },
  {
    id: 'swirl',
    label: 'Swirl',
    kind: 'float',
    min: -2,
    max: 2,
    step: 0.01,
    default: 0.3,
    modulatable: true,
    scenes: ['kaleido'],
    group: 'Shape',
  },
  {
    id: 'mediaScale',
    label: 'Media scale',
    kind: 'float',
    min: 0.1,
    max: 4,
    step: 0.01,
    default: 1,
    scenes: ['kaleido', 'tunnel'],
    group: 'Source',
  },
  {
    id: 'mediaOffset',
    label: 'Media offset',
    kind: 'vec2',
    default: [0, 0],
    scenes: ['kaleido', 'tunnel'],
    group: 'Source',
  },
];

const FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${GLSL_CONST}
${GLSL_SCENE_UNIFORMS}
${GLSL_SCREEN}
${GLSL_PALETTE}
${GLSL_HASH}
${GLSL_NOISE}
${GLSL_FBM}

uniform float uSeg;
uniform float uZoomSpeed;
uniform float uWarp;
uniform float uSwirl;
uniform int uSource;        // 0 procedural, 1/2/3 media
uniform sampler2D uMedia;
uniform float uMediaScale;
uniform vec2 uMediaOffset;
uniform float uMediaAspect;

vec3 sampleMedia(vec2 uv){
  // map fold-space to media uv
  uv = uv * uMediaScale + 0.5 + uMediaOffset;
  // aspect-correct
  uv.x = (uv.x - 0.5) / max(uMediaAspect, 0.001) + 0.5;
  return texture(uMedia, fract(uv)).rgb;
}

void main(){
  vec2 p = screenP(vUv);
  float a = atan(p.y, p.x);
  float r = length(p);

  // radial fold
  float s = TAU / uSeg;
  a = abs(mod(a, s) - 0.5*s);

  // log-polar infinite zoom
  float lr = log(max(r, 1e-4)) - uTime * uZoomSpeed * 0.35;
  a += uSwirl * lr * 0.25;   // angular twist over depth

  vec2 q = vec2(a*4.0, lr*1.3);

  vec3 col;
  if(uSource == 0){
    // nested domain-warp FBM
    vec2 warp = vec2(fbm(q + uTime*0.1), fbm(q + vec2(5.2, 1.3) - uTime*0.08));
    float w = fbm(q + uWarp*warp*2.0);
    float membrane = pow(max(0.0, w - 0.6), 2.0) * 1.1;
    float t = w + membrane + uTime*0.02;
    col = palette(t) * 0.82;
    // bright membranes as a controlled highlight, not a blowout
    col += membrane * palette(t + 0.3) * 0.7;
  } else {
    // media sampled through the same fold
    vec2 mp = vec2(cos(a), sin(a)) * exp(fract(lr)*0.0 + 0.0);
    // build a coordinate that scrolls with zoom for an infinite feel
    vec2 muv = vec2(a / s, fract(lr*0.4));
    muv = (muv - 0.5) + uWarp*0.1*vec2(fbm(q), fbm(q+3.3));
    col = sampleMedia(muv);
    // tint through palette for cohesion
    float lum = dot(col, vec3(0.299,0.587,0.114));
    col = mix(col, palette(lum + uTime*0.02), 0.35);
  }

  // depth fade toward center
  col *= 0.7 + 0.5*smoothstep(0.0, 1.2, r);
  frag = vec4(col, 1.0);
}
`;

export function bindMedia(p: Program, ctx: FrameContext, unit = 2) {
  const gl = ctx.gl;
  gl.activeTexture(gl.TEXTURE0 + unit);
  // Fall back to a 1x1 if no media bound yet.
  gl.bindTexture(gl.TEXTURE_2D, ctx.mediaTex ?? null);
  p.i1('uMedia', unit).f1('uMediaAspect', ctx.mediaAspect || 1);
}

export const kaleidoEntry = singlePassEntry({
  id: 'kaleido',
  label: 'Kaleido',
  description:
    'Radial-mirror kaleidoscope with log-polar infinite zoom. Procedural FBM or drop an image/video; "camera" uses your webcam.',
  descriptors: kaleidoDescriptors,
  frag: FRAG,
  setUniforms: (p, ctx) => {
    const src = enumIndex(ctx, 'source', KALEIDO_SOURCES);
    const off = vec2(ctx, 'mediaOffset', 0, 0);
    p.f1('uSeg', Math.max(2, Math.round(num(ctx, 'symmetry', 8))))
      .f1('uZoomSpeed', num(ctx, 'zoomSpeed', 0.6))
      .f1('uWarp', num(ctx, 'warp', 0.8))
      .f1('uSwirl', num(ctx, 'swirl', 0.3))
      .i1('uSource', ctx.mediaTex ? src : 0)
      .f1('uMediaScale', num(ctx, 'mediaScale', 1))
      .f2('uMediaOffset', off[0], off[1]);
    bindMedia(p, ctx);
  },
});
