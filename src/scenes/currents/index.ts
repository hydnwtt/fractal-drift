// Currents: flowing wavy contour bands (a domain-warped field) that bend around
// a chrome sphere. The sphere either drifts on its own or follows the pointer.
// Original generative visual inspired by liquid-flow / contour aesthetics.

import type { FrameContext, ParamDescriptor } from '../../engine/types';
import { Program } from '../../engine/Program';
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
import { num } from '../../engine/uniforms';

const descriptors: ParamDescriptor[] = [
  { id: 'flowSpeed', label: 'Flow speed', kind: 'float', min: 0, max: 3, step: 0.01, default: 0.7, modulatable: true, scenes: ['currents'], group: 'Flow' },
  { id: 'lineDensity', label: 'Line density', kind: 'float', min: 4, max: 60, step: 0.5, default: 26, modulatable: true, scenes: ['currents'], group: 'Flow' },
  { id: 'wobble', label: 'Wobble', kind: 'float', min: 0, max: 3, step: 0.01, default: 1.1, modulatable: true, scenes: ['currents'], group: 'Flow' },
  { id: 'flowScale', label: 'Flow scale', kind: 'float', min: 0.3, max: 3, step: 0.01, default: 1.1, scenes: ['currents'], group: 'Flow' },
  { id: 'ballRadius', label: 'Ball size', kind: 'float', min: 0.05, max: 0.5, step: 0.005, default: 0.22, modulatable: true, scenes: ['currents'], group: 'Ball' },
  { id: 'ballPush', label: 'Disruption', kind: 'float', min: 0, max: 1.2, step: 0.01, default: 0.5, modulatable: true, scenes: ['currents'], group: 'Ball' },
  { id: 'ballAuto', label: 'Auto-move ball', kind: 'bool', default: true, scenes: ['currents'], group: 'Ball' },
  { id: 'metal', label: 'Chrome', kind: 'float', min: 0, max: 1, step: 0.01, default: 0.85, scenes: ['currents'], group: 'Ball' },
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

uniform float uFlowSpeed;
uniform float uDensity;
uniform float uWobble;
uniform float uFlowScale;
uniform vec2 uBall;
uniform float uBallR;
uniform float uBallPush;
uniform float uMetal;

// Wavy horizontal contour field at point p (after any warping).
float fieldAt(vec2 p, float t){
  float w = fbm(p * uFlowScale + vec2(t, t*0.3));
  w += 0.5 * fbm(p * uFlowScale * 2.1 - vec2(t*0.7, 0.0));
  // bands run roughly horizontal, wobbled by the noise
  return p.y * uDensity + w * uWobble * uDensity * 0.5;
}

// Domain push: bend space outward around the ball so currents flow around it.
vec2 warpAroundBall(vec2 p){
  vec2 to = p - uBall;
  float d = length(to);
  float infl = uBallPush * exp(-(d*d) / (uBallR*uBallR*1.6));
  return p + normalize(to + 1e-5) * infl;
}

vec3 background(vec2 p, float t){
  vec2 wp = warpAroundBall(p);
  float f = fieldAt(wp, t);
  // contour lines
  float lw = fwidth(f);
  float tri = abs(fract(f) - 0.5);
  float line = 1.0 - smoothstep(0.0, lw*1.6, tri);
  // smooth color band from the underlying field
  vec3 deep = palette(0.72) * 0.18;
  vec3 lineCol = palette(0.0 + wp.y*0.15 + t*0.03);
  vec3 col = mix(deep, lineCol, line);
  // subtle directional sheen
  col += lineCol * line * 0.3 * smoothstep(0.0, 1.0, 0.5 + 0.5*sin(f*0.5));
  return col;
}

void main(){
  vec2 p = screenP(vUv);
  float t = uTime * uFlowSpeed;

  vec3 col = background(p, t);

  // ---- chrome sphere ----
  vec2 to = p - uBall;
  float d = length(to);
  if(d < uBallR){
    float z = sqrt(max(0.0, uBallR*uBallR - d*d));
    vec3 n = normalize(vec3(to, z));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 lightDir = normalize(vec3(0.45, 0.6, 0.7));

    float diff = max(0.0, dot(n, lightDir));
    float spec = pow(max(0.0, dot(reflect(-lightDir, n), viewDir)), 48.0);
    float fres = pow(1.0 - max(0.0, dot(n, viewDir)), 3.0);

    // chrome: reflect the surrounding flow field via the reflected ray
    vec3 refl = reflect(-viewDir, n);
    vec2 ruv = uBall + refl.xy * 0.6;
    vec3 env = background(ruv, t);

    vec3 base = mix(vec3(0.18), env, uMetal);
    vec3 ball = base * (0.35 + 0.75*diff);
    ball += vec3(1.0) * spec * (0.5 + 0.5*uMetal);
    ball += env * fres * 0.6;             // rim picks up the environment
    // contact shadow on the floor handled by darkening just outside (below)
    float edge = smoothstep(uBallR, uBallR-0.01, d);
    col = mix(col, ball, edge);
  } else {
    // soft contact shadow / displacement darkening ring around the ball
    float ring = smoothstep(uBallR*1.8, uBallR, d);
    col *= 1.0 - ring * 0.35;
  }

  frag = vec4(col, 1.0);
}
`;

// Auto-move path (Lissajous) for the ball when not pointer-driven.
function autoBall(time: number, aspect: number): [number, number] {
  return [Math.sin(time * 0.31) * aspect * 0.55, Math.cos(time * 0.41) * 0.5];
}

export const currentsEntry = singlePassEntry({
  id: 'currents',
  label: 'Currents',
  description:
    'Flowing contour currents that bend around a chrome sphere. Drag to move the ball, or let it drift on its own.',
  descriptors,
  frag: FRAG,
  setUniforms: (p: Program, ctx: FrameContext) => {
    const aspect = ctx.width / ctx.height;
    const auto = ctx.params['ballAuto'] !== false;
    let ball: [number, number];
    if (auto) {
      ball = autoBall(ctx.time, aspect);
    } else {
      ball = [ctx.nav.ballX, ctx.nav.ballY];
    }
    p.f1('uFlowSpeed', num(ctx, 'flowSpeed', 0.7))
      .f1('uDensity', num(ctx, 'lineDensity', 26))
      .f1('uWobble', num(ctx, 'wobble', 1.1))
      .f1('uFlowScale', num(ctx, 'flowScale', 1.1))
      .f2('uBall', ball[0], ball[1])
      .f1('uBallR', num(ctx, 'ballRadius', 0.22))
      .f1('uBallPush', num(ctx, 'ballPush', 0.5))
      .f1('uMetal', num(ctx, 'metal', 0.85));
  },
});
