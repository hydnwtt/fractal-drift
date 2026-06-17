// The modulation matrix: routes an audio band onto any modulatable param.
// effective[p] = base[p] (+|×) Σ source·amount, clamped to the param range.

import type { AudioFrame, ParamDescriptor, ParamValue, ResolvedParams } from '../engine/types';

export type ModSource = 'bass' | 'mid' | 'treble' | 'rms' | 'beat';

export type Modulation = {
  source: ModSource;
  target: string; // ParamDescriptor.id
  amount: number; // signed
  mode: 'add' | 'mult';
};

export function sourceValue(audio: AudioFrame, s: ModSource): number {
  switch (s) {
    case 'bass':
      return audio.bass;
    case 'mid':
      return audio.mid;
    case 'treble':
      return audio.treble;
    case 'rms':
      return audio.rms;
    case 'beat':
      return audio.beatEnv;
  }
}

/**
 * Resolve base params + audio modulations into the final per-frame values.
 * Only numeric params are modulated; others pass through.
 */
export function resolveParams(
  base: Record<string, ParamValue>,
  descriptors: ParamDescriptor[],
  mods: Modulation[],
  audio: AudioFrame,
): ResolvedParams {
  const out: ResolvedParams = { ...base };
  if (!audio.enabled || mods.length === 0) return out;

  const descById = new Map(descriptors.map((d) => [d.id, d]));

  // Accumulate additive and multiplicative contributions per target.
  const addAcc = new Map<string, number>();
  const mulAcc = new Map<string, number>();

  for (const m of mods) {
    const desc = descById.get(m.target);
    if (!desc || desc.modulatable === false) continue;
    const v = sourceValue(audio, m.source) * m.amount;
    if (m.mode === 'add') addAcc.set(m.target, (addAcc.get(m.target) ?? 0) + v);
    else mulAcc.set(m.target, (mulAcc.get(m.target) ?? 0) + v);
  }

  for (const desc of descriptors) {
    if (desc.kind !== 'float' && desc.kind !== 'int') continue;
    const baseVal = typeof base[desc.id] === 'number' ? (base[desc.id] as number) : Number(desc.default);
    let val = baseVal;
    const add = addAcc.get(desc.id);
    const mul = mulAcc.get(desc.id);
    if (add !== undefined) val += add * (desc.max !== undefined ? (desc.max - (desc.min ?? 0)) : 1);
    if (mul !== undefined) val *= 1 + mul;
    if (desc.min !== undefined) val = Math.max(desc.min, val);
    if (desc.max !== undefined) val = Math.min(desc.max, val);
    if (desc.kind === 'int') val = Math.round(val);
    out[desc.id] = val;
  }

  return out;
}
