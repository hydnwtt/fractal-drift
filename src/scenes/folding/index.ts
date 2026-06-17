// Folding fractals: per-pixel space folding (abs + rotate + scale, repeated).
// Kali set, Mandelbox-2D cross-section, Apollonian gasket (inversive fold).

import type { ParamDescriptor } from '../../engine/types';
import { singlePassEntry } from '../../engine/SinglePassScene';
import {
  GLSL_CONST,
  GLSL_SCENE_UNIFORMS,
  GLSL_SCREEN,
  GLSL_PALETTE,
  GLSL_ROT,
} from '../../shaders/lib/common';
import { enumIndex, num, vec2 } from '../../engine/uniforms';

export const FOLD_KINDS = ['kali', 'mandelbox2d', 'apollonian'];

const descriptors: ParamDescriptor[] = [
  {
    id: 'foldKind',
    label: 'Kind',
    kind: 'enum',
    options: FOLD_KINDS,
    default: 'kali',
    scenes: ['folding'],
    group: 'Fractal',
  },
  {
    id: 'folds',
    label: 'Iterations',
    kind: 'int',
    min: 2,
    max: 40,
    step: 1,
    default: 14,
    modulatable: true,
    scenes: ['folding'],
    group: 'Fractal',
  },
  {
    id: 'foldScale',
    label: 'Scale',
    kind: 'float',
    min: 0.3,
    max: 2.2,
    step: 0.001,
    default: 1.3,
    modulatable: true,
    scenes: ['folding'],
    group: 'Fractal',
  },
  {
    id: 'foldRotation',
    label: 'Rotation',
    kind: 'float',
    min: -3.14159,
    max: 3.14159,
    step: 0.001,
    default: 0.4,
    modulatable: true,
    scenes: ['folding'],
    group: 'Motion',
  },
  {
    id: 'foldOffset',
    label: 'Offset',
    kind: 'vec2',
    default: [0.8, 0.5],
    scenes: ['folding'],
    group: 'Fractal',
  },
  {
    id: 'foldAnimate',
    label: 'Animate rotation',
    kind: 'bool',
    default: true,
    scenes: ['folding'],
    group: 'Motion',
  },
  {
    id: 'colorScale',
    label: 'Color scale',
    kind: 'float',
    min: 0.02,
    max: 1.5,
    step: 0.001,
    default: 0.25,
    modulatable: true,
    scenes: ['folding'],
    group: 'Color',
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
${GLSL_ROT}

uniform int uKind;
uniform int uFolds;
uniform float uScale;
uniform float uRot;
uniform vec2 uOffset;
uniform float uColorScale;

void main(){
  vec2 sp = screenP(vUv);
  vec2 z = sp / uZoom + uCenter;
  mat2 R = rot2(uRot);

  float trap = 1e9;
  float m = 0.0;
  vec3 orbit = vec3(1e9);

  if(uKind == 2){
    // Apollonian-style inversive fold
    float scale = 1.0;
    for(int i=0;i<40;i++){
      if(i>=uFolds) break;
      z = mod(z - 1.0, 2.0) - 1.0;     // tile
      float r2 = dot(z,z);
      float k = uScale / r2;            // sphere inversion
      z *= k; scale *= k;
      z = R * z;
      trap = min(trap, abs(r2 - 0.5));
      orbit = min(orbit, vec3(abs(z.x), abs(z.y), r2));
    }
    m = length(z) / scale;
    float t = log(m + 1.0) * 2.0 + trap;
    vec3 col = palette(t + uTime*0.03);
    col *= 0.4 + 0.8*exp(-trap*3.0);
    col += palette(orbit.z).rgb * exp(-orbit.x*4.0) * 0.5;
    frag = vec4(col, 1.0);
    return;
  }

  for(int i=0;i<40;i++){
    if(i>=uFolds) break;
    // box fold
    z = abs(z);
    z = R * z;
    if(uKind == 1){
      // Mandelbox-2D: box fold already done via abs; sphere fold
      float r2 = dot(z,z);
      if(r2 < 0.25) z *= 4.0;
      else if(r2 < 1.0) z /= r2;
    }
    // scale + offset (Kali reciprocal happens via offset divide below)
    z = z * uScale - uOffset;
    if(uKind == 0){
      // Kali: reciprocal
      float r2 = dot(z,z);
      z = z / max(r2, 1e-4);
    }
    trap = min(trap, length(z));
    orbit = min(orbit, vec3(abs(z.x), abs(z.y), dot(z,z)));
  }

  float t = trap * uColorScale * 6.0 + float(uFolds)*0.01;
  vec3 col = palette(t + uTime*0.02);
  col *= 0.5 + 0.7*exp(-trap*1.5);
  col += palette(orbit.x*2.0) * exp(-orbit.y*3.0) * 0.4;
  frag = vec4(col, 1.0);
}
`;

export const foldingEntry = singlePassEntry({
  id: 'folding',
  label: 'Folding',
  description:
    'Space-folding fractals — Kali set, Mandelbox-2D, Apollonian gasket. Pan/zoom to explore the nested structure.',
  descriptors,
  frag: FRAG,
  setUniforms: (p, ctx) => {
    let rot = num(ctx, 'foldRotation', 0.4);
    if (ctx.params['foldAnimate'] !== false) rot += ctx.time * 0.05;
    const off = vec2(ctx, 'foldOffset', 0.8, 0.5);
    p.i1('uKind', enumIndex(ctx, 'foldKind', FOLD_KINDS))
      .i1('uFolds', Math.round(num(ctx, 'folds', 14)))
      .f1('uScale', num(ctx, 'foldScale', 1.3))
      .f1('uRot', rot)
      .f2('uOffset', off[0], off[1])
      .f1('uColorScale', num(ctx, 'colorScale', 0.25));
  },
});
