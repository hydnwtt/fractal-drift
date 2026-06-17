// Flame variation taxonomy (subset). Names map to integer ids used in the
// shader's applyVar(). Order matters — it's the wire format for presets.

export const VARIATIONS = [
  'linear',
  'sinusoidal',
  'spherical',
  'swirl',
  'horseshoe',
  'polar',
  'handkerchief',
  'disc',
  'julia',
  'julian',
  'bubble',
  'blur',
];

export function variationId(name: string): number {
  const i = VARIATIONS.indexOf(name);
  return i < 0 ? 0 : i;
}
