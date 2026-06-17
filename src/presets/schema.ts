import type { ParamValue, SceneId } from '../engine/types';
import type { Modulation } from '../audio/modulation';

export type Preset = {
  v: 1;
  scene: SceneId;
  params: Record<string, ParamValue>;
  palette: { id: string; cycleSpeed: number; phase?: number };
  audio?: { modulations: Modulation[] };
  rider?: { enabled: boolean; skin: string };
  name?: string;
};
