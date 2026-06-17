// Shared GLSL chunks, exported as strings so scene shaders can compose them
// with template literals (no preprocessor/#include plugin required).

export const GLSL_CONST = /* glsl */ `
const float PI = 3.14159265359;
const float TAU = 6.28318530718;
`;

// Common per-frame uniforms set by SinglePassScene for every single-pass scene.
export const GLSL_SCENE_UNIFORMS = /* glsl */ `
uniform vec2 uResolution;
uniform float uTime;
uniform float uDt;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float uBeat;
uniform vec2 uCenter;
uniform float uZoom;
uniform vec2 uLook;
`;

// Helper to build normalized screen coords: returns aspect-corrected p in
// roughly [-1,1] on the short axis, with vUv being 0..1 screen uv.
export const GLSL_SCREEN = /* glsl */ `
vec2 screenP(vec2 uv){
  vec2 p = (uv*2.0 - 1.0);
  p.x *= uResolution.x / uResolution.y;
  return p;
}
`;

// Hashing + value/gradient noise (Inigo Quilez style).
export const GLSL_HASH = /* glsl */ `
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){
  vec3 p3 = fract(vec3(p.xyx)*0.1031);
  p3 += dot(p3, p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec2 hash22(vec2 p){
  vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973));
  p3 += dot(p3, p3.yzx+33.33);
  return fract((p3.xx+p3.yz)*p3.zy);
}
vec3 hash33(vec3 p3){
  p3 = fract(p3*vec3(0.1031,0.1030,0.0973));
  p3 += dot(p3, p3.yxz+33.33);
  return fract((p3.xxy+p3.yxx)*p3.zyx);
}
`;

export const GLSL_NOISE = /* glsl */ `
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f*f*(3.0-2.0*f);
  float a = hash12(i);
  float b = hash12(i+vec2(1.0,0.0));
  float c = hash12(i+vec2(0.0,1.0));
  float d = hash12(i+vec2(1.0,1.0));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
`;

// 5-octave FBM, lacunarity 2, gain 0.5, +1.7 offset per octave (Appendix A).
export const GLSL_FBM = /* glsl */ `
float fbm(vec2 p){
  float v = 0.0; float amp = 0.5;
  for(int i=0;i<5;i++){
    v += amp * vnoise(p);
    p = p*2.0 + 1.7;
    amp *= 0.5;
  }
  return v;
}
`;

// IQ cosine palette + global color cycle phase. Palette coefficients arrive as
// uniforms so the same code serves every scene.
export const GLSL_PALETTE = /* glsl */ `
uniform vec3 uPalA; uniform vec3 uPalB; uniform vec3 uPalC; uniform vec3 uPalD;
uniform float uPalPhase;
vec3 palette(float t){
  return uPalA + uPalB * cos(TAU*(uPalC*(t + uPalPhase) + uPalD));
}
`;

// Final color grade shared by all scenes: gamma lift pow(col,0.85) (Appendix A).
export const GLSL_GRADE = /* glsl */ `
vec3 grade(vec3 col){
  col = max(col, 0.0);
  return pow(col, vec3(0.85));
}
`;

// Radial kaleidoscope fold helper used by kaleido, tunnel, and the post mirror.
export const GLSL_SYMMETRY = /* glsl */ `
vec2 kaleidoFold(vec2 p, float seg){
  float a = atan(p.y, p.x);
  float r = length(p);
  float s = TAU / seg;
  a = abs(mod(a, s) - 0.5*s);
  return vec2(cos(a), sin(a)) * r;
}
`;

// 2D rotation.
export const GLSL_ROT = /* glsl */ `
mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
`;
