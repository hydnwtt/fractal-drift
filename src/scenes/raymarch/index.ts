// 3D raymarched fly-through — the showpiece. Sphere-traces a distance
// estimator (Mandelbulb / Mandelbox / Quaternion Julia), flies a swaying camera
// path, colors from the orbit trap through the cosine palette. Step/iteration
// counts are gated by `detail` (set from the quality selector).

import type { ParamDescriptor } from '../../engine/types';
import { singlePassEntry } from '../../engine/SinglePassScene';
import {
  GLSL_CONST,
  GLSL_SCENE_UNIFORMS,
  GLSL_SCREEN,
  GLSL_PALETTE,
} from '../../shaders/lib/common';
import { enumIndex, num, vec2 } from '../../engine/uniforms';

export const DE_FORMULAS = ['mandelbulb', 'mandelbox', 'quatjulia'];

const descriptors: ParamDescriptor[] = [
  {
    id: 'deFormula',
    label: 'Formula',
    kind: 'enum',
    options: DE_FORMULAS,
    default: 'mandelbulb',
    scenes: ['raymarch'],
    group: 'Fractal',
  },
  {
    id: 'power',
    label: 'Power',
    kind: 'float',
    min: 2,
    max: 12,
    step: 0.01,
    default: 8,
    modulatable: true,
    scenes: ['raymarch'],
    group: 'Fractal',
  },
  {
    id: 'boxScale',
    label: 'Box scale',
    kind: 'float',
    min: -3,
    max: -1.2,
    step: 0.01,
    default: -2,
    modulatable: true,
    scenes: ['raymarch'],
    group: 'Fractal',
  },
  {
    id: 'quatC',
    label: 'Quaternion C',
    kind: 'vec2',
    default: [-0.45, 0.25],
    scenes: ['raymarch'],
    group: 'Fractal',
  },
  {
    id: 'detail',
    label: 'Detail (steps)',
    kind: 'int',
    min: 24,
    max: 220,
    step: 1,
    default: 110,
    scenes: ['raymarch'],
    group: 'Quality',
  },
  {
    id: 'glow',
    label: 'Glow',
    kind: 'float',
    min: 0,
    max: 2,
    step: 0.01,
    default: 0.7,
    modulatable: true,
    scenes: ['raymarch'],
    group: 'Color',
  },
  {
    id: 'fogDensity',
    label: 'Fog',
    kind: 'float',
    min: 0,
    max: 1,
    step: 0.001,
    default: 0.12,
    modulatable: true,
    scenes: ['raymarch'],
    group: 'Color',
  },
  {
    id: 'flySpeed',
    label: 'Fly speed',
    kind: 'float',
    min: 0,
    max: 4,
    step: 0.01,
    default: 1,
    modulatable: true,
    scenes: ['raymarch'],
    group: 'Motion',
  },
  {
    id: 'autoOrbit',
    label: 'Auto orbit',
    kind: 'float',
    min: 0,
    max: 1,
    step: 0.01,
    default: 0.3,
    modulatable: true,
    scenes: ['raymarch'],
    group: 'Motion',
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

uniform int uFormula;
uniform float uPower;
uniform float uBoxScale;
uniform vec2 uQuatC;
uniform int uMaxSteps;
uniform float uGlow;
uniform float uFog;
uniform vec3 uRo;
uniform mat3 uCam;

// --- Distance estimators. de() fills the orbit trap ---

float deMandelbulb(vec3 pos, out vec4 trap){
  vec3 z = pos;
  float dr = 1.0;
  float r = 0.0;
  trap = vec4(abs(z), dot(z,z));
  for(int i=0;i<8;i++){
    r = length(z);
    if(r > 2.0) break;
    float theta = acos(clamp(z.z/r, -1.0, 1.0));
    float phi = atan(z.y, z.x);
    float zr = pow(r, uPower);
    dr = pow(r, uPower-1.0)*uPower*dr + 1.0;
    theta *= uPower; phi *= uPower;
    z = zr*vec3(sin(theta)*cos(phi), sin(theta)*sin(phi), cos(theta)) + pos;
    trap = min(trap, vec4(abs(z), dot(z,z)));
  }
  return 0.5*log(r)*r/dr;
}

float deMandelbox(vec3 pos, out vec4 trap){
  vec3 z = pos;
  float dr = 1.0;
  float scale = uBoxScale;
  trap = vec4(abs(z), dot(z,z));
  for(int i=0;i<12;i++){
    // box fold
    z = clamp(z, -1.0, 1.0)*2.0 - z;
    // sphere fold
    float r2 = dot(z,z);
    if(r2 < 0.25){ float t = 4.0; z *= t; dr *= t; }
    else if(r2 < 1.0){ float t = 1.0/r2; z *= t; dr *= t; }
    z = z*scale + pos;
    dr = dr*abs(scale) + 1.0;
    trap = min(trap, vec4(abs(z), dot(z,z)));
  }
  return length(z)/abs(dr);
}

float deQuatJulia(vec3 pos, out vec4 trap){
  vec4 z = vec4(pos, 0.0);
  vec4 c = vec4(uQuatC, 0.3, 0.1);
  float dr = 1.0;
  trap = vec4(abs(z.xyz), dot(z,z));
  for(int i=0;i<10;i++){
    dr = 2.0*length(z)*dr + 1.0;
    // quaternion square
    z = vec4(
      z.x*z.x - dot(z.yzw, z.yzw),
      2.0*z.x*z.yzw
    ) + c;
    float m = dot(z,z);
    trap = min(trap, vec4(abs(z.xyz), m));
    if(m > 16.0) break;
  }
  float r = length(z);
  return 0.5*r*log(r)/dr;
}

float de(vec3 p, out vec4 trap){
  if(uFormula == 1) return deMandelbox(p, trap);
  if(uFormula == 2) return deQuatJulia(p, trap);
  return deMandelbulb(p, trap);
}

vec3 calcNormal(vec3 p){
  vec2 e = vec2(0.0008, 0.0);
  vec4 t;
  return normalize(vec3(
    de(p+e.xyy,t)-de(p-e.xyy,t),
    de(p+e.yxy,t)-de(p-e.yxy,t),
    de(p+e.yyx,t)-de(p-e.yyx,t)
  ));
}

void main(){
  vec2 p = screenP(vUv);
  vec3 ro = uRo;
  vec3 rd = normalize(uCam * vec3(p, 1.6));

  float t = 0.0;
  vec4 trap = vec4(1e9);
  vec4 bestTrap = vec4(1e9);
  bool hit = false;
  float glowAccum = 0.0;
  for(int i=0;i<256;i++){
    if(i >= uMaxSteps) break;
    vec3 pos = ro + rd*t;
    vec4 tr;
    float d = de(pos, tr);
    glowAccum += exp(-d*40.0);     // proximity glow
    if(d < 0.0006*t + 0.0002){ hit = true; bestTrap = tr; break; }
    t += d * 0.82;                 // step relaxation
    if(t > 14.0) break;
  }

  vec3 col;
  if(hit){
    vec3 pos = ro + rd*t;
    vec3 n = calcNormal(pos);
    // orbit-trap -> palette
    float tt = sqrt(bestTrap.w)*0.6 + bestTrap.x*0.5;
    vec3 base = palette(tt + uTime*0.02);
    vec3 lightDir = normalize(vec3(0.6, 0.7, -0.4));
    float diff = max(0.0, dot(n, lightDir))*0.7 + 0.3;
    // cheap AO from step count proxy
    float ao = clamp(1.0 - float(t)*0.06, 0.2, 1.0);
    float fres = pow(1.0 - max(0.0, dot(n, -rd)), 3.0);
    col = base * diff * ao;
    col += base * fres * 1.2;       // rim glow
    // fog
    col = mix(col, vec3(0.01,0.02,0.05), 1.0 - exp(-uFog*t*t));
  } else {
    // background tinted by accumulated glow
    col = vec3(0.01, 0.015, 0.03);
  }
  col += palette(uTime*0.05) * glowAccum * 0.015 * uGlow;
  frag = vec4(col, 1.0);
}
`;

export const raymarchEntry = singlePassEntry({
  id: 'raymarch',
  label: 'Raymarch',
  description:
    '3D fly-through of a fractal distance estimator — Mandelbulb, Mandelbox, Quaternion Julia. Drag to look around.',
  descriptors,
  frag: FRAG,
  setUniforms: (p, ctx) => {
    const fly = num(ctx, 'flySpeed', 1);
    const orbit = num(ctx, 'autoOrbit', 0.3);
    const t = ctx.time;

    // Camera path: slow auto-orbit around the object + breathing distance.
    const radius = 2.4 + Math.sin(t * 0.2) * 0.5;
    const ang = t * 0.1 * orbit + ctx.nav.yaw;
    const height = Math.sin(t * 0.13 * fly) * 0.6 + ctx.nav.pitch;
    const ro: [number, number, number] = [
      Math.sin(ang) * radius,
      height,
      Math.cos(ang) * radius,
    ];

    // Build a look-at basis toward the origin with a little sway.
    const target: [number, number, number] = [
      Math.sin(t * 0.3) * 0.15,
      Math.sin(t * 0.23) * 0.12,
      0,
    ];
    const f = norm(sub(target, ro));
    const r = norm(cross(f, [0, 1, 0]));
    const u = cross(r, f);

    const q = vec2(ctx, 'quatC', -0.45, 0.25);
    p.i1('uFormula', enumIndex(ctx, 'deFormula', DE_FORMULAS))
      .f1('uPower', num(ctx, 'power', 8))
      .f1('uBoxScale', num(ctx, 'boxScale', -2))
      .f2('uQuatC', q[0], q[1])
      .i1('uMaxSteps', Math.round(num(ctx, 'detail', 110)))
      .f1('uGlow', num(ctx, 'glow', 0.7))
      .f1('uFog', num(ctx, 'fogDensity', 0.12))
      .f3('uRo', ro[0], ro[1], ro[2]);
    // mat3 columns: right, up, forward
    p.gl.uniformMatrix3fv(
      p.gl.getUniformLocation(p.program, 'uCam'),
      false,
      [r[0], r[1], r[2], u[0], u[1], u[2], f[0], f[1], f[2]],
    );
  },
});

// tiny vec3 helpers
type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
