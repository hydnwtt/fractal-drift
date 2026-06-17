// Winding perspective tunnel. Appendix A: depth = 0.35/r + time*flySpeed*0.6;
// sway = (sin(t*.30)*.25 + sin(t*.17)*.15, cos(t*.23)*.22 + sin(t*.11)*.10)*swayAmt;
// fog = smoothstep(0, 0.95, r). Kaleidoscoped walls; reuses kaleido sources.
// Exposes the vanishing-point sway for the Rider overlay.

import type { ParamDescriptor } from '../../engine/types';
import { singlePassEntry } from '../../engine/SinglePassScene';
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
import { KALEIDO_SOURCES, kaleidoDescriptors, bindMedia } from '../kaleido';

// Compute the tunnel sway vanishing-point offset (shared with the Rider).
export function tunnelSway(time: number, swayAmt: number): [number, number] {
  const x = (Math.sin(time * 0.3) * 0.25 + Math.sin(time * 0.17) * 0.15) * swayAmt;
  const y = (Math.cos(time * 0.23) * 0.22 + Math.sin(time * 0.11) * 0.1) * swayAmt;
  return [x, y];
}

const tunnelOnly: ParamDescriptor[] = [
  {
    id: 'flySpeed',
    label: 'Fly speed',
    kind: 'float',
    min: 0,
    max: 4,
    step: 0.01,
    default: 1,
    modulatable: true,
    scenes: ['tunnel', 'raymarch'],
    group: 'Motion',
  },
  {
    id: 'sway',
    label: 'Sway',
    kind: 'float',
    min: 0,
    max: 2,
    step: 0.01,
    default: 1,
    modulatable: true,
    scenes: ['tunnel', 'raymarch'],
    group: 'Motion',
  },
  {
    id: 'wallTwist',
    label: 'Wall twist',
    kind: 'float',
    min: -2,
    max: 2,
    step: 0.01,
    default: 0.4,
    modulatable: true,
    scenes: ['tunnel'],
    group: 'Shape',
  },
];

// Reuse symmetry/warp/source/media descriptors from kaleido.
const sharedFromKaleido = kaleidoDescriptors.filter((d) => d.scenes?.includes('tunnel'));

const descriptors: ParamDescriptor[] = [...tunnelOnly, ...sharedFromKaleido];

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
uniform float uFlySpeed;
uniform vec2 uSwayPt;
uniform float uWarp;
uniform float uTwist;
uniform int uSource;
uniform sampler2D uMedia;
uniform float uMediaScale;
uniform vec2 uMediaOffset;
uniform float uMediaAspect;

vec3 sampleMedia(vec2 uv){
  uv = uv * uMediaScale + 0.5 + uMediaOffset;
  uv.x = (uv.x - 0.5) / max(uMediaAspect, 0.001) + 0.5;
  return texture(uMedia, fract(uv)).rgb;
}

void main(){
  vec2 p = screenP(vUv);
  // winding vanishing point
  p -= uSwayPt;

  float a = atan(p.y, p.x);
  float r = length(p);

  // perspective depth into the tube
  float depth = 0.35 / max(r, 1e-3) + uTime * uFlySpeed * 0.6;

  // kaleido walls
  float s = TAU / uSeg;
  float ka = abs(mod(a, s) - 0.5*s);
  ka += uTwist * depth * 0.1;

  vec2 q = vec2(ka*3.0, depth);

  vec3 col;
  if(uSource == 0){
    vec2 warp = vec2(fbm(q + uTime*0.1), fbm(q*1.3 - uTime*0.07));
    float w = fbm(q + uWarp*warp*2.0);
    float membrane = pow(max(0.0, w - 0.55), 2.0) * 1.3;
    float t = w + membrane + depth*0.05;
    col = palette(t);
    col += membrane * palette(t + 0.3) * 1.1;
  } else {
    vec2 muv = vec2(ka / s, fract(depth*0.25));
    muv = (muv - 0.5) + uWarp*0.08*vec2(fbm(q), fbm(q+2.7));
    col = sampleMedia(muv);
    float lum = dot(col, vec3(0.299,0.587,0.114));
    col = mix(col, palette(lum + depth*0.04), 0.3);
  }

  // depth fog (Appendix A): fade the far center
  float fog = smoothstep(0.0, 0.95, r);
  col *= mix(0.15, 1.0, fog);

  frag = vec4(col, 1.0);
}
`;

export const tunnelEntry = singlePassEntry({
  id: 'tunnel',
  label: 'Tunnel',
  description:
    'Winding kaleido tube flying toward a swaying vanishing point. Drives the Rider overlay; reuses the kaleido sources on the walls.',
  descriptors,
  frag: FRAG,
  setUniforms: (p, ctx) => {
    const swayAmt = num(ctx, 'sway', 1);
    const sway = tunnelSway(ctx.time, swayAmt);
    const src = enumIndex(ctx, 'source', KALEIDO_SOURCES);
    const off = vec2(ctx, 'mediaOffset', 0, 0);
    p.f1('uSeg', Math.max(2, Math.round(num(ctx, 'symmetry', 8))))
      .f1('uFlySpeed', num(ctx, 'flySpeed', 1))
      .f2('uSwayPt', sway[0], sway[1])
      .f1('uWarp', num(ctx, 'warp', 0.8))
      .f1('uTwist', num(ctx, 'wallTwist', 0.4))
      .i1('uSource', ctx.mediaTex ? src : 0)
      .f1('uMediaScale', num(ctx, 'mediaScale', 1))
      .f2('uMediaOffset', off[0], off[1]);
    bindMedia(p, ctx);
  },
});
