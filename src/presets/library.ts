// Bundled starter presets per scene — good places to begin exploring.

import type { Preset } from './schema';
import type { SceneId } from '../engine/types';

const mk = (
  scene: SceneId,
  name: string,
  params: Preset['params'],
  paletteId: string,
  cycleSpeed = 0.4,
): Preset => ({
  v: 1,
  scene,
  name,
  params,
  palette: { id: paletteId, cycleSpeed, phase: 0 },
});

export const LIBRARY: Record<SceneId, Preset[]> = {
  escape: [
    mk('escape', 'Drifting Julia', { formula: 'julia', juliaAnimate: true, detail: 200, colorScale: 0.16 }, 'aurora', 0.5),
    mk('escape', 'Burning Ship', { formula: 'burningShip', detail: 220, colorScale: 0.12 }, 'ember', 0.3),
    mk('escape', 'Newton Marble', { formula: 'newton', detail: 60 }, 'plasma', 0.6),
    mk('escape', 'Phoenix', { formula: 'phoenix', phoenixP: -0.5, detail: 200, colorScale: 0.2 }, 'voltage', 0.4),
  ],
  kaleido: [
    mk('kaleido', 'Macro Mandala', { symmetry: 8, zoomSpeed: 0.6, warp: 0.9, swirl: 0.3 }, 'lagoon', 0.4),
    mk('kaleido', 'Deep Swirl', { symmetry: 12, zoomSpeed: 1.0, warp: 1.2, swirl: 0.8 }, 'neon', 0.6),
    mk('kaleido', 'Slow Bloom', { symmetry: 6, zoomSpeed: 0.3, warp: 0.6, swirl: 0.1 }, 'mint', 0.2),
  ],
  tunnel: [
    mk('tunnel', 'Warp Drive', { flySpeed: 1.5, sway: 1.2, symmetry: 8, wallTwist: 0.6 }, 'voltage', 0.5),
    mk('tunnel', 'Lazy River', { flySpeed: 0.6, sway: 0.8, symmetry: 6, wallTwist: 0.2 }, 'lagoon', 0.3),
  ],
  folding: [
    mk('folding', 'Kali Ornaments', { foldKind: 'kali', folds: 14, foldScale: 1.3, colorScale: 0.25 }, 'plasma', 0.4),
    mk('folding', 'Apollonian', { foldKind: 'apollonian', folds: 18, foldScale: 1.0 }, 'bruise', 0.3),
    mk('folding', 'Mandelbox 2D', { foldKind: 'mandelbox2d', folds: 12, foldScale: 1.4 }, 'neon', 0.5),
  ],
  raymarch: [
    mk('raymarch', 'Mandelbulb Flight', { deFormula: 'mandelbulb', power: 8, glow: 0.8, fogDensity: 0.1 }, 'aurora', 0.4),
    mk('raymarch', 'Mandelbox Halls', { deFormula: 'mandelbox', boxScale: -2, glow: 0.6 }, 'voltage', 0.3),
    mk('raymarch', 'Quaternion', { deFormula: 'quatjulia', glow: 0.9 }, 'bruise', 0.5),
  ],
  living: [
    mk('living', 'Coral', { livingKind: 'grayScott', feed: 0.0545, kill: 0.062 }, 'lagoon', 0.3),
    mk('living', 'Mitosis', { livingKind: 'grayScott', feed: 0.0367, kill: 0.0649 }, 'plasma', 0.4),
    mk('living', 'Silk Flow', { livingKind: 'curlFlow', flowScale: 2.5, flowSpeed: 1, recolor: 0.7 }, 'aurora', 0.5),
  ],
  flames: [
    mk('flames', 'Spiral Gasket', { flamePreset: 'sierpinski', brightness: 1.4, gamma: 2.2 }, 'neon', 0.5),
    mk('flames', 'Nova Bloom', { flamePreset: 'nova', brightness: 1.6 }, 'plasma', 0.4),
    mk('flames', 'Lotus', { flamePreset: 'lotus', brightness: 1.3 }, 'lagoon', 0.3),
  ],
  grid: [
    mk('grid', 'Outrun', { gridSpeed: 2.0, sunSize: 0.34, sunStripes: 11, mountains: 0.6 }, 'neon', 0.3),
    mk('grid', 'Miami Dawn', { gridSpeed: 1.0, sunSize: 0.42, starDensity: 0.7, mountains: 0.3 }, 'ember', 0.2),
    mk('grid', 'Hyperspace', { gridSpeed: 4.0, gridGlow: 1.4, sunSize: 0.18, mountains: 0 }, 'voltage', 0.6),
  ],
  currents: [
    mk('currents', 'Liquid Chrome', { flowSpeed: 0.7, lineDensity: 26, wobble: 1.1, ballPush: 0.5, ballAuto: true }, 'bruise', 0.3),
    mk('currents', 'Slow Tide', { flowSpeed: 0.35, lineDensity: 18, wobble: 0.8, ballRadius: 0.3, ballAuto: true }, 'lagoon', 0.2),
    mk('currents', 'Riptide', { flowSpeed: 1.6, lineDensity: 40, wobble: 1.8, ballPush: 0.9, ballAuto: true }, 'plasma', 0.4),
  ],
};
