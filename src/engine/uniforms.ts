// Shared uniform helpers so every scene wires palette/time the same way.

import type { FrameContext } from './types';
import { Program } from './Program';

export function setPaletteUniforms(p: Program, ctx: FrameContext) {
  const pal = ctx.palette;
  p.vec3('uPalA', pal.a)
    .vec3('uPalB', pal.b)
    .vec3('uPalC', pal.c)
    .vec3('uPalD', pal.d)
    .f1('uPalPhase', pal.phase);
}

export function num(ctx: FrameContext, id: string, fallback = 0): number {
  const v = ctx.params[id];
  return typeof v === 'number' ? v : fallback;
}

export function bool(ctx: FrameContext, id: string, fallback = false): boolean {
  const v = ctx.params[id];
  return typeof v === 'boolean' ? v : fallback;
}

export function vec2(ctx: FrameContext, id: string, fx = 0, fy = 0): [number, number] {
  const v = ctx.params[id];
  if (Array.isArray(v)) return [v[0], v[1]];
  return [fx, fy];
}

export function enumIndex(ctx: FrameContext, id: string, options: string[]): number {
  const v = ctx.params[id];
  const i = options.indexOf(String(v));
  return i < 0 ? 0 : i;
}
