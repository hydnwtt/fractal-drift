import { create } from 'zustand';
import type { ParamValue, Quality, SceneId } from './engine/types';
import { allDescriptors } from './scenes/registry';
import { DEFAULT_PALETTE, PALETTES } from './palette/cosine';
import type { Modulation } from './audio/modulation';

export type AudioState = {
  enabled: boolean;
  source: 'mic' | 'file' | null;
  gain: number;
  modulations: Modulation[];
};

export type State = {
  sceneId: SceneId;
  playing: boolean;
  params: Record<string, ParamValue>;
  palette: { id: string; cycleSpeed: number; phase: number };
  audio: AudioState;
  rider: { enabled: boolean; skin: string };
  quality: Quality;
  recording: boolean;
  uiHidden: boolean;

  // actions
  setScene: (id: SceneId) => void;
  setParam: (id: string, value: ParamValue) => void;
  setParams: (params: Record<string, ParamValue>) => void;
  togglePlay: () => void;
  setPalette: (id: string) => void;
  stepPalette: (dir: number) => void;
  setCycleSpeed: (v: number) => void;
  setPalettePhase: (v: number) => void;
  setQuality: (q: Quality) => void;
  setRider: (enabled: boolean) => void;
  setRiderSkin: (skin: string) => void;
  setAudio: (patch: Partial<AudioState>) => void;
  addModulation: (m: Modulation) => void;
  updateModulation: (i: number, patch: Partial<Modulation>) => void;
  removeModulation: (i: number) => void;
  setRecording: (v: boolean) => void;
  setUiHidden: (v: boolean) => void;
  hydrate: (patch: Partial<State>) => void;
};

// Build default param values from every scene's descriptors.
function defaultParams(): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const d of allDescriptors()) {
    out[d.id] = Array.isArray(d.default) ? [...(d.default as [number, number])] : d.default;
  }
  return out;
}

// 2-3 default audio routes per scene (Dancing-Flames style starting point).
export const DEFAULT_ROUTES: Record<SceneId, Modulation[]> = {
  escape: [
    { source: 'bass', target: 'driftSpeed', amount: 0.6, mode: 'add' },
    { source: 'treble', target: 'colorScale', amount: 0.4, mode: 'add' },
  ],
  kaleido: [
    { source: 'bass', target: 'zoomSpeed', amount: 0.5, mode: 'add' },
    { source: 'beat', target: 'swirl', amount: 0.6, mode: 'add' },
    { source: 'treble', target: 'warp', amount: 0.4, mode: 'add' },
  ],
  tunnel: [
    { source: 'bass', target: 'flySpeed', amount: 0.7, mode: 'add' },
    { source: 'beat', target: 'sway', amount: 0.5, mode: 'add' },
  ],
  folding: [
    { source: 'bass', target: 'foldScale', amount: 0.2, mode: 'add' },
    { source: 'treble', target: 'colorScale', amount: 0.4, mode: 'add' },
  ],
  raymarch: [
    { source: 'bass', target: 'flySpeed', amount: 0.6, mode: 'add' },
    { source: 'beat', target: 'glow', amount: 0.8, mode: 'add' },
    { source: 'treble', target: 'power', amount: 0.3, mode: 'add' },
  ],
  living: [
    { source: 'bass', target: 'flowSpeed', amount: 0.6, mode: 'add' },
    { source: 'treble', target: 'recolor', amount: 0.3, mode: 'add' },
  ],
  flames: [
    { source: 'bass', target: 'brightness', amount: 0.5, mode: 'add' },
    { source: 'beat', target: 'flameRotation', amount: 0.6, mode: 'add' },
  ],
  grid: [
    { source: 'bass', target: 'gridSpeed', amount: 0.7, mode: 'add' },
    { source: 'beat', target: 'gridGlow', amount: 0.6, mode: 'add' },
    { source: 'treble', target: 'sunSize', amount: 0.3, mode: 'add' },
  ],
  currents: [
    { source: 'bass', target: 'ballPush', amount: 0.6, mode: 'add' },
    { source: 'treble', target: 'wobble', amount: 0.5, mode: 'add' },
    { source: 'beat', target: 'ballRadius', amount: 0.4, mode: 'add' },
  ],
};

export const useStore = create<State>((set, get) => ({
  sceneId: 'escape',
  playing: true,
  params: defaultParams(),
  palette: { id: DEFAULT_PALETTE, cycleSpeed: 0.4, phase: 0 },
  audio: { enabled: false, source: null, gain: 1, modulations: [] },
  rider: { enabled: false, skin: 'racer' },
  quality: 'high',
  recording: false,
  uiHidden: false,

  setScene: (id) => set({ sceneId: id }),
  setParam: (id, value) => set((s) => ({ params: { ...s.params, [id]: value } })),
  setParams: (params) => set((s) => ({ params: { ...s.params, ...params } })),
  togglePlay: () => set((s) => ({ playing: !s.playing })),
  setPalette: (id) => set((s) => ({ palette: { ...s.palette, id } })),
  stepPalette: (dir) =>
    set((s) => {
      const i = PALETTES.findIndex((p) => p.id === s.palette.id);
      const next = (i + dir + PALETTES.length) % PALETTES.length;
      return { palette: { ...s.palette, id: PALETTES[next].id } };
    }),
  setCycleSpeed: (v) => set((s) => ({ palette: { ...s.palette, cycleSpeed: v } })),
  setPalettePhase: (v) => set((s) => ({ palette: { ...s.palette, phase: v } })),
  setQuality: (q) => set({ quality: q }),
  setRider: (enabled) => set((s) => ({ rider: { ...s.rider, enabled } })),
  setRiderSkin: (skin) => set((s) => ({ rider: { ...s.rider, skin } })),
  setAudio: (patch) => set((s) => ({ audio: { ...s.audio, ...patch } })),
  addModulation: (m) => set((s) => ({ audio: { ...s.audio, modulations: [...s.audio.modulations, m] } })),
  updateModulation: (i, patch) =>
    set((s) => ({
      audio: {
        ...s.audio,
        modulations: s.audio.modulations.map((m, j) => (j === i ? { ...m, ...patch } : m)),
      },
    })),
  removeModulation: (i) =>
    set((s) => ({ audio: { ...s.audio, modulations: s.audio.modulations.filter((_, j) => j !== i) } })),
  setRecording: (v) => set({ recording: v }),
  setUiHidden: (v) => set({ uiHidden: v }),
  hydrate: (patch) => set((s) => ({ ...s, ...patch })),
}));
