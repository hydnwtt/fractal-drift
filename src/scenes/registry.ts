// Scene registry: static metadata + descriptors (no GL) plus a factory.
// The store reads descriptors for defaults; the renderer calls create().

import type { ParamDescriptor, Scene, SceneId } from '../engine/types';

export type SceneEntry = {
  id: SceneId;
  label: string;
  description: string;
  passes: 'single' | 'feedback' | 'accumulate';
  descriptors: ParamDescriptor[];
  create: (gl: WebGL2RenderingContext) => Scene;
};

import { escapeEntry } from './escape';
import { kaleidoEntry } from './kaleido';
import { tunnelEntry } from './tunnel';
import { foldingEntry } from './folding';
import { raymarchEntry } from './raymarch';
import { livingEntry } from './living';
import { flamesEntry } from './flames';
import { gridEntry } from './grid';
import { currentsEntry } from './currents';

export const SCENES: SceneEntry[] = [
  escapeEntry,
  kaleidoEntry,
  tunnelEntry,
  foldingEntry,
  raymarchEntry,
  livingEntry,
  flamesEntry,
  gridEntry,
  currentsEntry,
];

export const SCENE_BY_ID = new Map(SCENES.map((s) => [s.id, s]));

export function getSceneEntry(id: SceneId): SceneEntry {
  return SCENE_BY_ID.get(id) ?? SCENES[0];
}

// All descriptors across all scenes, keyed by id (for default param values).
export function allDescriptors(): ParamDescriptor[] {
  const seen = new Set<string>();
  const out: ParamDescriptor[] = [];
  for (const s of SCENES) {
    for (const d of s.descriptors) {
      if (seen.has(d.id)) continue;
      seen.add(d.id);
      out.push(d);
    }
  }
  return out;
}

// Descriptors visible for a given scene (respecting the `scenes` filter).
export function descriptorsForScene(id: SceneId): ParamDescriptor[] {
  const entry = getSceneEntry(id);
  return entry.descriptors.filter((d) => !d.scenes || d.scenes.includes(id));
}
