// Synthwave grid: an infinite perspective grid rushing forward toward a striped
// sun on the horizon, under a field of stars. Single pass; the grid/sun colors
// come from the global palette so color-cycling and audio modulation apply.

import type { ParamDescriptor } from '../../engine/types';
import { singlePassEntry } from '../../engine/SinglePassScene';
import {
  GLSL_CONST,
  GLSL_SCENE_UNIFORMS,
  GLSL_SCREEN,
  GLSL_PALETTE,
  GLSL_HASH,
} from '../../shaders/lib/common';
import { num } from '../../engine/uniforms';

const descriptors: ParamDescriptor[] = [
  { id: 'gridSpeed', label: 'Speed', kind: 'float', min: 0, max: 6, step: 0.01, default: 1.6, modulatable: true, scenes: ['grid'], group: 'Motion' },
  { id: 'horizon', label: 'Horizon', kind: 'float', min: -0.4, max: 0.4, step: 0.005, default: 0.02, scenes: ['grid'], group: 'Layout' },
  { id: 'gridScale', label: 'Grid density', kind: 'float', min: 0.4, max: 3, step: 0.01, default: 1.2, modulatable: true, scenes: ['grid'], group: 'Layout' },
  { id: 'gridGlow', label: 'Grid glow', kind: 'float', min: 0, max: 2, step: 0.01, default: 1.0, modulatable: true, scenes: ['grid'], group: 'Color' },
  { id: 'sunSize', label: 'Sun size', kind: 'float', min: 0.05, max: 0.6, step: 0.005, default: 0.32, modulatable: true, scenes: ['grid'], group: 'Sun' },
  { id: 'sunStripes', label: 'Sun stripes', kind: 'float', min: 0, max: 24, step: 0.5, default: 11, scenes: ['grid'], group: 'Sun' },
  { id: 'starDensity', label: 'Stars', kind: 'float', min: 0, max: 1, step: 0.01, default: 0.5, scenes: ['grid'], group: 'Sky' },
  { id: 'mountains', label: 'Mountains', kind: 'float', min: 0, max: 1, step: 0.01, default: 0.6, scenes: ['grid'], group: 'Layout' },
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

uniform float uSpeed;
uniform float uHorizon;
uniform float uGridScale;
uniform float uGridGlow;
uniform float uSunSize;
uniform float uStripes;
uniform float uStars;
uniform float uMountains;

// Anti-aliased grid mask from a 2D coordinate (lines on integer boundaries).
float gridMask(vec2 p){
  vec2 d = fwidth(p);
  vec2 a = abs(fract(p) - 0.5);
  vec2 g = (0.5 - a) / d;          // pixel distance to nearest line
  return 1.0 - clamp(min(g.x, g.y), 0.0, 1.0);
}

// Star field in the sky.
float stars(vec2 uv){
  vec2 g = floor(uv * 40.0);
  vec2 f = fract(uv * 40.0);
  float h = hash12(g);
  if(h < 1.0 - uStars*0.12) return 0.0;
  vec2 c = hash22(g);
  float d = length(f - c);
  float tw = 0.6 + 0.4*sin(uTime*3.0 + h*30.0);
  return smoothstep(0.12, 0.0, d) * tw;
}

void main(){
  vec2 p = screenP(vUv);
  float horizon = uHorizon;

  vec3 col;

  // ---- sky gradient ----
  float skyT = clamp((p.y - horizon) / (1.0 - horizon), 0.0, 1.0);
  vec3 skyTop = palette(0.62);
  vec3 skyBot = palette(0.5) * 0.4;
  col = mix(skyBot, skyTop * 0.5, skyT) * 0.5;
  col *= 0.4;

  if(p.y >= horizon){
    // stars (fade out toward horizon)
    float sky = stars(vec2(p.x, p.y)) * smoothstep(horizon, horizon+0.5, p.y);
    col += vec3(sky);

    // ---- striped sun ----
    vec2 sc = vec2(p.x, p.y - (horizon + uSunSize*0.9));
    float r = length(sc / vec2(1.0, 1.0));
    float disk = smoothstep(uSunSize, uSunSize - 0.006, r);
    // vertical gradient across the sun
    float gy = clamp((sc.y + uSunSize) / (2.0*uSunSize), 0.0, 1.0);
    vec3 sunCol = mix(palette(0.05), palette(0.62), gy);
    // horizontal stripe gaps, thicker toward the bottom
    float sy = (sc.y + uSunSize) / (2.0*uSunSize);   // 0 bottom .. 1 top
    float stripe = smoothstep(0.0, 0.06, sin(sy*PI*uStripes)*0.5 + 0.5 - (1.0 - sy)*0.55);
    stripe = clamp(stripe + smoothstep(0.55, 1.0, sy), 0.0, 1.0);
    col = mix(col, sunCol, disk * stripe);
    // sun glow
    col += sunCol * smoothstep(uSunSize*2.2, 0.0, r) * 0.25;

    // ---- distant mountains silhouette ----
    if(uMountains > 0.01){
      float m = 0.0;
      m += 0.5*sin(p.x*3.0 + 1.0);
      m += 0.25*sin(p.x*7.0 - 2.0);
      m += 0.12*sin(p.x*17.0);
      float mh = horizon + 0.02 + m*0.05*uMountains;
      float mountainMask = smoothstep(mh, mh-0.004, p.y) * step(horizon, p.y);
      col = mix(col, palette(0.55)*0.18, mountainMask);
    }
  } else {
    // ---- ground plane perspective grid ----
    float depth = 1.0 / (horizon - p.y);            // 0 at far, grows near
    float x = p.x * depth;
    float z = depth + uTime * uSpeed;
    float g = gridMask(vec2(x, z) * uGridScale);

    vec3 gridCol = palette(0.15 + uTime*0.0);
    vec3 glowCol = palette(0.0);
    // fade with distance (fog) toward the horizon
    float fog = smoothstep(0.0, 0.6, horizon - p.y);
    vec3 ground = palette(0.5) * 0.04;
    col = ground;
    col += gridCol * g * uGridGlow * fog;
    // horizon glow line
    col += glowCol * smoothstep(0.04, 0.0, abs(p.y - horizon)) * 0.8;
    // reflected sun shimmer on the floor
    col += palette(0.05) * smoothstep(0.18, 0.0, abs(x)) * fog * 0.15;
  }

  frag = vec4(col, 1.0);
}
`;

export const gridEntry = singlePassEntry({
  id: 'grid',
  label: 'Grid',
  description:
    'Retro synthwave grid rushing toward a striped horizon sun under a field of stars. Tune speed, density, sun and sky.',
  descriptors,
  frag: FRAG,
  setUniforms: (p, ctx) => {
    p.f1('uSpeed', num(ctx, 'gridSpeed', 1.6))
      .f1('uHorizon', num(ctx, 'horizon', 0.02))
      .f1('uGridScale', num(ctx, 'gridScale', 1.2))
      .f1('uGridGlow', num(ctx, 'gridGlow', 1))
      .f1('uSunSize', num(ctx, 'sunSize', 0.32))
      .f1('uStripes', num(ctx, 'sunStripes', 11))
      .f1('uStars', num(ctx, 'starDensity', 0.5))
      .f1('uMountains', num(ctx, 'mountains', 0.6));
  },
});
