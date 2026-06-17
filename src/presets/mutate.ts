// Randomizer ("Surprise") + MutaGen-style mutation of the active params.

import type { ParamDescriptor, ParamValue, SceneId } from '../engine/types';
import { descriptorsForScene } from '../scenes/registry';
import { PALETTES } from '../palette/cosine';

function randIn(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function randomValue(d: ParamDescriptor): ParamValue {
  switch (d.kind) {
    case 'float': {
      const v = randIn(d.min ?? 0, d.max ?? 1);
      return d.step ? Math.round(v / d.step) * d.step : v;
    }
    case 'int':
      return Math.round(randIn(d.min ?? 0, d.max ?? 10));
    case 'bool':
      return Math.random() > 0.5;
    case 'enum':
      return d.options![Math.floor(Math.random() * d.options!.length)];
    case 'vec2':
      return [randIn(-1, 1), randIn(-1, 1)];
    default:
      return d.default;
  }
}

/** Full randomize within sane ranges. */
export function surprise(sceneId: SceneId): {
  params: Record<string, ParamValue>;
  paletteId: string;
} {
  const descs = descriptorsForScene(sceneId);
  const params: Record<string, ParamValue> = {};
  for (const d of descs) {
    // Keep a few structural params at their default so results stay legible.
    if (d.id === 'detail' || d.id === 'folds') {
      params[d.id] = d.default;
      continue;
    }
    params[d.id] = randomValue(d);
  }
  const paletteId = PALETTES[Math.floor(Math.random() * PALETTES.length)].id;
  return { params, paletteId };
}

/** Jitter the current params slightly to produce a nearby variation. */
export function mutate(
  sceneId: SceneId,
  current: Record<string, ParamValue>,
  strength = 0.2,
): Record<string, ParamValue> {
  const descs = descriptorsForScene(sceneId);
  const out: Record<string, ParamValue> = {};
  for (const d of descs) {
    const base = current[d.id] ?? d.default;
    if (d.kind === 'float' || d.kind === 'int') {
      const range = (d.max ?? 1) - (d.min ?? 0);
      let v = (typeof base === 'number' ? base : Number(d.default)) + randIn(-1, 1) * range * strength;
      v = Math.max(d.min ?? -Infinity, Math.min(d.max ?? Infinity, v));
      out[d.id] = d.kind === 'int' ? Math.round(v) : d.step ? Math.round(v / d.step) * d.step : v;
    } else if (d.kind === 'vec2' && Array.isArray(base)) {
      out[d.id] = [base[0] + randIn(-1, 1) * strength, base[1] + randIn(-1, 1) * strength];
    } else if (d.kind === 'enum' && Math.random() < strength) {
      out[d.id] = d.options![Math.floor(Math.random() * d.options!.length)];
    } else {
      out[d.id] = base;
    }
  }
  return out;
}
