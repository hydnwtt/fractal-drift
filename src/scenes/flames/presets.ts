// Curated flame presets. A flame is a small IFS: weighted affine transforms,
// each post-processed by a nonlinear variation, with a per-transform color
// index sampled through the palette. (Simplified from the full FlameDefinition
// in presets/schema.ts — one variation per transform for the GPU engine.)

import { variationId } from './variations';

export type FlameTransform = {
  // affine: x' = a*x + b*y + e ; y' = c*x + d*y + f
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  variation: string;
  weight: number;
  color: number; // 0..1 palette index
};

export type FlamePreset = {
  id: string;
  label: string;
  transforms: FlameTransform[];
};

const T = (
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
  variation: string,
  weight: number,
  color: number,
): FlameTransform => ({ a, b, c, d, e, f, variation, weight, color });

export const FLAME_PRESETS: FlamePreset[] = [
  {
    id: 'sierpinski',
    label: 'Spiral Gasket',
    transforms: [
      T(0.5, 0, 0, 0.5, -0.5, -0.5, 'linear', 1, 0.1),
      T(0.5, 0, 0, 0.5, 0.5, -0.5, 'swirl', 1, 0.5),
      T(0.5, 0, 0, 0.5, 0, 0.5, 'spherical', 1, 0.85),
    ],
  },
  {
    id: 'nova',
    label: 'Nova Bloom',
    transforms: [
      T(0.62, -0.4, 0.4, 0.62, 0.1, 0.0, 'julia', 1.0, 0.15),
      T(0.4, 0.3, -0.3, 0.4, -0.2, 0.3, 'spherical', 0.8, 0.55),
      T(0.55, 0, 0, 0.55, 0.3, -0.2, 'horseshoe', 0.7, 0.9),
    ],
  },
  {
    id: 'lotus',
    label: 'Lotus',
    transforms: [
      T(0.5, 0, 0, 0.5, 0, 0, 'polar', 1.0, 0.2),
      T(0.45, 0.2, -0.2, 0.45, 0.4, 0.0, 'handkerchief', 0.9, 0.6),
      T(0.5, 0, 0, 0.5, -0.3, 0.3, 'disc', 0.8, 0.95),
    ],
  },
  {
    id: 'bubbles',
    label: 'Bubble Field',
    transforms: [
      T(0.6, 0, 0, 0.6, 0.2, 0.2, 'bubble', 1.0, 0.1),
      T(0.5, 0.3, -0.3, 0.5, -0.3, -0.1, 'julian', 0.8, 0.5),
      T(0.55, 0, 0, 0.55, 0.0, -0.3, 'sinusoidal', 0.7, 0.8),
    ],
  },
  {
    id: 'veil',
    label: 'Smoke Veil',
    transforms: [
      T(0.7, 0.1, -0.1, 0.7, 0, 0, 'swirl', 1.0, 0.25),
      T(0.4, 0.5, -0.5, 0.4, 0.3, 0.3, 'blur', 0.6, 0.6),
      T(0.5, 0, 0, 0.5, -0.4, 0.2, 'spherical', 0.8, 0.9),
    ],
  },
];

export const MAX_TRANSFORMS = 6;

// Pack a preset into flat arrays for shader uniforms.
export function packFlame(preset: FlamePreset) {
  const n = Math.min(preset.transforms.length, MAX_TRANSFORMS);
  const t1 = new Float32Array(MAX_TRANSFORMS * 3); // (a,b,e)
  const t2 = new Float32Array(MAX_TRANSFORMS * 3); // (c,d,f)
  const varType = new Int32Array(MAX_TRANSFORMS);
  const color = new Float32Array(MAX_TRANSFORMS);
  const cumWeight = new Float32Array(MAX_TRANSFORMS);
  let total = 0;
  for (let i = 0; i < n; i++) total += preset.transforms[i].weight;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const tr = preset.transforms[i];
    t1[i * 3] = tr.a;
    t1[i * 3 + 1] = tr.b;
    t1[i * 3 + 2] = tr.e;
    t2[i * 3] = tr.c;
    t2[i * 3 + 1] = tr.d;
    t2[i * 3 + 2] = tr.f;
    varType[i] = variationId(tr.variation);
    color[i] = tr.color;
    acc += tr.weight / total;
    cumWeight[i] = acc;
  }
  // Fill remaining cumulative weights so random picks never fall through.
  for (let i = n; i < MAX_TRANSFORMS; i++) cumWeight[i] = 1;
  return { n, t1, t2, varType, color, cumWeight };
}
