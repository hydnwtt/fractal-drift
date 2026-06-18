// Core engine type definitions — the single source of truth for scenes,
// parameters, and the per-frame render context.

export type SceneId =
  | 'escape'
  | 'kaleido'
  | 'tunnel'
  | 'folding'
  | 'raymarch'
  | 'living'
  | 'flames'
  | 'grid'
  | 'currents';

export type ParamValue = number | boolean | string | [number, number];

export type ParamKind = 'float' | 'int' | 'bool' | 'enum' | 'color' | 'vec2';

export type ParamDescriptor = {
  id: string;
  label: string;
  kind: ParamKind;
  min?: number;
  max?: number;
  step?: number;
  default: ParamValue;
  options?: string[]; // for enum
  modulatable?: boolean; // can audio drive it?
  scenes?: SceneId[]; // which scenes show it (omit = all)
  group?: string; // UI grouping label
};

// Audio-derived bands, computed each frame by the AudioEngine.
export type AudioFrame = {
  enabled: boolean;
  bass: number;
  mid: number;
  treble: number;
  rms: number;
  level: number;
  beat: boolean;
  beatEnv: number; // decaying pulse 0..1
};

export const EMPTY_AUDIO: AudioFrame = {
  enabled: false,
  bass: 0,
  mid: 0,
  treble: 0,
  rms: 0,
  level: 0,
  beat: false,
  beatEnv: 0,
};

// Resolved (post-modulation) parameter values for a frame.
export type ResolvedParams = Record<string, ParamValue>;

export type FrameContext = {
  gl: WebGL2RenderingContext;
  time: number; // seconds since start (paused-aware)
  dt: number; // seconds since last frame
  frame: number;
  width: number; // drawing buffer width
  height: number; // drawing buffer height
  params: ResolvedParams; // resolved, modulated params keyed by id
  audio: AudioFrame;
  palette: PaletteUniform;
  // Camera / navigation state shared across scenes.
  nav: NavState;
  quality: Quality;
  // Optional external media texture (image/video/camera) for kaleido/tunnel.
  mediaTex: WebGLTexture | null;
  mediaAspect: number;
  // The framebuffer the renderer wants the final scene color in. Feedback
  // scenes that bind their own FBOs must restore this before their last pass.
  targetFbo: WebGLFramebuffer | null;
};

export type Quality = 'low' | 'medium' | 'high';

export type NavState = {
  // Pan/zoom for 2D scenes.
  centerX: number;
  centerY: number;
  zoom: number;
  // Look angles for 3D scenes (radians).
  yaw: number;
  pitch: number;
  // Draggable "ball" position (aspect-corrected screen space) for the Currents
  // scene; updated by pointer drag when auto-move is off.
  ballX: number;
  ballY: number;
};

export type PaletteUniform = {
  a: [number, number, number];
  b: [number, number, number];
  c: [number, number, number];
  d: [number, number, number];
  phase: number; // animated global color-cycle phase
};

export type RenderTargets = {
  width: number;
  height: number;
};

export interface Scene {
  id: SceneId;
  label: string;
  passes: 'single' | 'feedback' | 'accumulate';
  params: ParamDescriptor[];
  init(gl: WebGL2RenderingContext, rt: RenderTargets): void;
  resize(w: number, h: number): void;
  // Render the scene into the currently-bound framebuffer.
  render(ctx: FrameContext): void;
  dispose(): void;
  /** Per-scene info text shown in the UI. */
  description?: string;
}
