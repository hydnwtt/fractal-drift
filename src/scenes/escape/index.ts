// Escape-time fractals: Mandelbrot/Julia, Burning Ship, Multibrot, Phoenix,
// Celtic, Newton. One shader switched by `formula`. Smooth iteration coloring
// (Appendix A: bailout |z|^2>256, n - log2(log2(|z|^2)) + 4, shimmer).

import type { ParamDescriptor } from '../../engine/types';
import { singlePassEntry } from '../../engine/SinglePassScene';
import {
  GLSL_CONST,
  GLSL_SCENE_UNIFORMS,
  GLSL_SCREEN,
  GLSL_PALETTE,
  GLSL_ROT,
} from '../../shaders/lib/common';
import { enumIndex, num, bool, vec2 } from '../../engine/uniforms';

export const FORMULAS = [
  'mandelbrot',
  'julia',
  'burningShip',
  'multibrot',
  'phoenix',
  'celtic',
  'newton',
];

export const TRAP_SHAPES = ['none', 'point', 'cross', 'circle'];

const descriptors: ParamDescriptor[] = [
  {
    id: 'formula',
    label: 'Formula',
    kind: 'enum',
    options: FORMULAS,
    default: 'julia',
    scenes: ['escape'],
    group: 'Fractal',
  },
  {
    id: 'detail',
    label: 'Detail (iterations)',
    kind: 'int',
    min: 32,
    max: 512,
    step: 1,
    default: 180,
    modulatable: true,
    scenes: ['escape'],
    group: 'Fractal',
  },
  {
    id: 'power',
    label: 'Power (Multibrot)',
    kind: 'float',
    min: 2,
    max: 8,
    step: 0.01,
    default: 2,
    modulatable: true,
    scenes: ['escape'],
    group: 'Fractal',
  },
  {
    id: 'phoenixP',
    label: 'Phoenix p',
    kind: 'float',
    min: -1,
    max: 1,
    step: 0.001,
    default: -0.5,
    modulatable: true,
    scenes: ['escape'],
    group: 'Fractal',
  },
  {
    id: 'juliaSeed',
    label: 'Julia seed',
    kind: 'vec2',
    default: [-0.4, 0.6],
    scenes: ['escape'],
    group: 'Fractal',
  },
  {
    id: 'juliaAnimate',
    label: 'Animate Julia seed',
    kind: 'bool',
    default: true,
    scenes: ['escape'],
    group: 'Fractal',
  },
  {
    id: 'driftSpeed',
    label: 'Drift speed',
    kind: 'float',
    min: 0,
    max: 3,
    step: 0.01,
    default: 1,
    modulatable: true,
    scenes: ['escape'],
    group: 'Motion',
  },
  {
    id: 'orbitTrapShape',
    label: 'Orbit trap',
    kind: 'enum',
    options: TRAP_SHAPES,
    default: 'none',
    scenes: ['escape'],
    group: 'Color',
  },
  {
    id: 'colorScale',
    label: 'Color scale',
    kind: 'float',
    min: 0.02,
    max: 1.5,
    step: 0.001,
    default: 0.18,
    modulatable: true,
    scenes: ['escape'],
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

uniform int uFormula;
uniform int uMaxIter;
uniform float uPower;
uniform float uPhoenixP;
uniform vec2 uSeed;
uniform int uTrap;
uniform float uColorScale;

vec2 cmul(vec2 a, vec2 b){ return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x); }
vec2 cdiv(vec2 a, vec2 b){ float d = dot(b,b); return vec2(a.x*b.x+a.y*b.y, a.y*b.x-a.x*b.y)/d; }
vec2 cpow(vec2 z, float p){
  float r = length(z);
  if(r < 1e-12) return vec2(0.0);
  float a = atan(z.y, z.x);
  float rp = pow(r, p);
  return rp * vec2(cos(p*a), sin(p*a));
}

float trapDist(vec2 z, int shape){
  if(shape == 1) return length(z);                 // point at origin
  if(shape == 2) return min(abs(z.x), abs(z.y));   // cross
  if(shape == 3) return abs(length(z) - 0.5);      // circle
  return 1e9;
}

void main(){
  vec2 sp = screenP(vUv);
  vec2 uv = sp / uZoom + uCenter;

  vec2 z, c;
  vec2 zPrev = vec2(0.0);
  bool escaped = false;
  float sn = 0.0;
  float trap = 1e9;
  int root = 0;

  if(uFormula == 1){ z = uv; c = uSeed; }          // julia
  else if(uFormula == 4){ z = uv; c = uSeed; zPrev = vec2(0.0); } // phoenix uses c=seed
  else { z = vec2(0.0); c = uv; }                  // mandelbrot family

  // Newton handled separately below.
  if(uFormula == 6){
    // Newton's method on z^3 - 1. Color by basin + iteration.
    z = uv;
    float minDist = 1e9;
    int iters = 0;
    for(int i=0;i<512;i++){
      if(i >= uMaxIter) break;
      vec2 z2 = cmul(z,z);
      vec2 z3 = cmul(z2,z);
      vec2 f = z3 - vec2(1.0,0.0);
      vec2 df = 3.0*z2;
      z = z - cdiv(f, df);
      iters = i;
      // roots of z^3=1
      vec2 r0 = vec2(1.0,0.0);
      vec2 r1 = vec2(-0.5, 0.8660254);
      vec2 r2 = vec2(-0.5,-0.8660254);
      float d0 = length(z-r0), d1 = length(z-r1), d2 = length(z-r2);
      float m = min(d0, min(d1,d2));
      if(m < 1e-4){
        root = d0<d1 ? (d0<d2?0:2) : (d1<d2?1:2);
        minDist = m;
        break;
      }
    }
    float shade = float(iters)/float(uMaxIter);
    float t = float(root)/3.0 + shade*0.5;
    vec3 col = palette(t);
    col *= 0.5 + 0.7*(1.0 - shade);
    frag = vec4(col, 1.0);
    return;
  }

  int iters = 0;
  for(int i=0;i<512;i++){
    if(i >= uMaxIter){ break; }
    iters = i;
    vec2 zn;
    if(uFormula == 2){ // burning ship
      vec2 a = vec2(abs(z.x), abs(z.y));
      zn = cmul(a,a) + c;
    } else if(uFormula == 3){ // multibrot
      zn = cpow(z, uPower) + c;
    } else if(uFormula == 4){ // phoenix: z' = z^2 + c + p*zPrev
      zn = cmul(z,z) + c + uPhoenixP * zPrev;
      zPrev = z;
    } else if(uFormula == 5){ // celtic: real part abs
      vec2 z2 = cmul(z,z);
      zn = vec2(abs(z2.x), z2.y) + c;
    } else { // mandelbrot / julia
      zn = cmul(z,z) + c;
    }
    z = zn;
    trap = min(trap, trapDist(z, uTrap));
    float m2 = dot(z,z);
    if(m2 > 256.0){ escaped = true; sn = float(i);
      // smooth iteration
      sn = float(i) - log2(log2(m2)) + 4.0;
      break;
    }
  }

  vec3 col;
  if(uTrap != 0){
    // Orbit-trap coloring (works for interior + exterior).
    float t = trap * 2.5;
    col = palette(t + uTime*0.02);
    if(!escaped) col *= 0.6;
  } else if(!escaped){
    col = vec3(0.02, 0.02, 0.04);     // inside set
  } else {
    float shimmer = 0.55 + 0.45*sin(sn*0.25);
    float t = sn * uColorScale;
    col = palette(t) * shimmer;
  }

  // subtle vignette
  float v = 1.0 - 0.25*dot(sp,sp)*0.18;
  col *= v;
  frag = vec4(col, 1.0);
}
`;

export const escapeEntry = singlePassEntry({
  id: 'escape',
  label: 'Escape',
  description:
    'Escape-time fractals — Mandelbrot, Julia, Burning Ship, Multibrot, Phoenix, Celtic, Newton. Pan with drag, zoom with wheel.',
  descriptors,
  frag: FRAG,
  setUniforms: (p, ctx) => {
    const formula = enumIndex(ctx, 'formula', FORMULAS);
    p.i1('uFormula', formula)
      .i1('uMaxIter', Math.round(num(ctx, 'detail', 180)))
      .f1('uPower', num(ctx, 'power', 2))
      .f1('uPhoenixP', num(ctx, 'phoenixP', -0.5))
      .i1('uTrap', enumIndex(ctx, 'orbitTrapShape', TRAP_SHAPES))
      .f1('uColorScale', num(ctx, 'colorScale', 0.18));

    // Julia animated seed along the radius-0.7885 circle (Appendix A).
    let seed = vec2(ctx, 'juliaSeed', -0.4, 0.6);
    if (formula === 1 && bool(ctx, 'juliaAnimate', true)) {
      const theta = ctx.time * num(ctx, 'driftSpeed', 1) * 0.6;
      seed = [0.7885 * Math.cos(theta), 0.7885 * Math.sin(theta)];
    }
    p.f2('uSeed', seed[0], seed[1]);
  },
});
