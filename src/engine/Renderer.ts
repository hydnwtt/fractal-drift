// The renderer owns the GL context, the RAF loop, render targets, the post
// chain, navigation input, the media texture, and palette cycling. It reads a
// plain state snapshot from the store each frame so render-loop state never
// touches React.

import type {
  AudioFrame,
  FrameContext,
  NavState,
  PaletteUniform,
  Quality,
  Scene,
  SceneId,
} from './types';
import { EMPTY_AUDIO } from './types';
import { FBO } from './RenderTargets';
import { FullscreenTriangle } from './fullscreen';
import { Bloom } from './post/bloom';
import { getSceneEntry } from '../scenes/registry';
import { getPalette } from '../palette/cosine';
import { resolveParams, type Modulation } from '../audio/modulation';
import { AudioEngine } from '../audio/AudioEngine';

export type RenderSnapshot = {
  sceneId: SceneId;
  playing: boolean;
  params: Record<string, any>;
  palette: { id: string; cycleSpeed: number; phase: number };
  audioGain: number;
  modulations: Modulation[];
  quality: Quality;
};

export type OverlayInfo = {
  sceneId: SceneId;
  vpX: number; // vanishing-point x, normalized -1..1
  vpY: number;
  flySpeed: number;
  beat: number;
  level: number;
};

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  readonly canvas: HTMLCanvasElement;
  readonly audio = new AudioEngine();

  private tri: FullscreenTriangle;
  private sceneFbo: FBO;
  private bloom: Bloom;
  private scene: Scene | null = null;
  private currentSceneId: SceneId | null = null;

  private raf = 0;
  private lastT = 0;
  private clock = 0; // pause-aware seconds
  private frame = 0;
  private cyclePhase = 0;

  private dpr = 1;
  private cssW = 1;
  private cssH = 1;

  private nav: NavState = { centerX: 0, centerY: 0, zoom: 1, yaw: 0, pitch: 0, ballX: 0, ballY: 0 };
  private audioFrame: AudioFrame = EMPTY_AUDIO;
  private overlay: OverlayInfo = {
    sceneId: 'escape',
    vpX: 0,
    vpY: 0,
    flySpeed: 1,
    beat: 0,
    level: 0,
  };

  // Media texture state.
  private mediaTex: WebGLTexture | null = null;
  private mediaEl: HTMLVideoElement | null = null;
  private mediaImg: HTMLImageElement | null = null;
  private mediaAspect = 1;

  private getState: () => RenderSnapshot;
  private dragging = false;
  private lastPointer = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement, getState: () => RenderSnapshot) {
    this.canvas = canvas;
    this.getState = getState;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      preserveDrawingBuffer: true, // needed for PNG capture / captureStream
      alpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 is not available in this browser.');
    }
    this.gl = gl;
    // Float render targets + float blending (flames/living need these).
    gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('EXT_float_blend');
    gl.getExtension('OES_texture_float_linear');

    this.tri = new FullscreenTriangle(gl);
    this.sceneFbo = new FBO(gl, 1, 1, 'rgba16f');
    this.bloom = new Bloom(gl, this.tri);

    this.attachInput();
  }

  // ---- lifecycle ----

  start() {
    this.lastT = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      this.tick(now);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  dispose() {
    this.stop();
    this.scene?.dispose();
    this.tri.dispose();
    this.sceneFbo.dispose();
    this.bloom.dispose();
    if (this.mediaTex) this.gl.deleteTexture(this.mediaTex);
    this.detachInput();
  }

  getOverlayInfo(): OverlayInfo {
    return this.overlay;
  }

  getAudioFrame(): AudioFrame {
    return this.audioFrame;
  }

  resetNav(sceneId: SceneId) {
    this.nav = { centerX: 0, centerY: 0, zoom: 1, yaw: 0, pitch: 0, ballX: 0, ballY: 0 };
    if (sceneId === 'escape') this.nav.zoom = 0.6;
    if (sceneId === 'folding') this.nav.zoom = 0.8;
  }

  // Convert a client pointer position to aspect-corrected screen space
  // (matches the shader's screenP: short axis in [-1,1]).
  private pointerToScreen(clientX: number, clientY: number): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    const aspect = rect.width / rect.height;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
    return [nx * aspect, -ny];
  }

  // ---- sizing ----

  setQuality(q: Quality) {
    const ratio = window.devicePixelRatio || 1;
    this.dpr = q === 'low' ? 1 : q === 'medium' ? Math.min(ratio, 1.5) : Math.min(ratio, 2);
    this.applySize();
  }

  resize(cssW: number, cssH: number) {
    this.cssW = cssW;
    this.cssH = cssH;
    this.applySize();
  }

  private applySize() {
    const w = Math.max(1, Math.floor(this.cssW * this.dpr));
    const h = Math.max(1, Math.floor(this.cssH * this.dpr));
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.sceneFbo.resize(w, h);
    this.bloom.resize(w, h);
    this.scene?.resize(w, h);
  }

  // ---- scene switching ----

  private failedScenes = new Set<SceneId>();

  private ensureScene(id: SceneId) {
    if (this.currentSceneId === id && this.scene) return;
    if (this.failedScenes.has(id)) return; // don't retry a broken scene every frame
    const prev = this.scene;
    const prevId = this.currentSceneId;
    try {
      const entry = getSceneEntry(id);
      const next = entry.create(this.gl);
      next.init(this.gl, { width: this.canvas.width, height: this.canvas.height });
      next.resize(this.canvas.width, this.canvas.height);
      prev?.dispose();
      this.scene = next;
      this.currentSceneId = id;
      this.resetNav(id);
    } catch (e) {
      // Keep the previous scene running rather than freezing the whole app.
      this.failedScenes.add(id);
      this.currentSceneId = prevId;
      console.error(`Scene "${id}" failed to initialize:`, e);
    }
  }

  // ---- the frame ----

  private tick(now: number) {
    const state = this.getState();
    const dt = Math.min(0.05, (now - this.lastT) / 1000);
    this.lastT = now;

    this.ensureScene(state.sceneId);
    if (state.playing) {
      this.clock += dt;
      this.cyclePhase += dt * state.palette.cycleSpeed * 0.1;
    }
    this.frame++;

    // Audio
    this.audio.setGain(state.audioGain);
    this.audioFrame = this.audio.sample(dt);

    // Resolve params with modulation
    const entry = getSceneEntry(state.sceneId);
    const resolved = resolveParams(
      state.params,
      entry.descriptors,
      state.modulations,
      this.audioFrame,
    );

    // Update media texture if it's a video/camera feed.
    this.updateMediaTexture();

    // Palette uniform
    const pal = getPalette(state.palette.id);
    const palette: PaletteUniform = {
      a: pal.a,
      b: pal.b,
      c: pal.c,
      d: pal.d,
      phase: state.palette.phase + this.cyclePhase,
    };

    const ctx: FrameContext = {
      gl: this.gl,
      time: this.clock,
      dt,
      frame: this.frame,
      width: this.canvas.width,
      height: this.canvas.height,
      params: resolved,
      audio: this.audioFrame,
      palette,
      nav: this.nav,
      quality: state.quality,
      mediaTex: this.mediaTex,
      mediaAspect: this.mediaAspect,
      targetFbo: this.sceneFbo.fbo,
    };

    // Render scene into the scene FBO.
    const gl = this.gl;
    this.sceneFbo.bind();
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.scene!.render(ctx);

    // Bloom composite to the default framebuffer.
    const glow = typeof resolved.glow === 'number' ? (resolved.glow as number) : 0.6;
    this.bloom.render(this.sceneFbo.tex, glow, () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    });

    this.updateOverlay(state, resolved);
  }

  private updateOverlay(state: RenderSnapshot, resolved: Record<string, any>) {
    const sway = typeof resolved.sway === 'number' ? resolved.sway : 1;
    const t = this.clock;
    let vpX = 0;
    let vpY = 0;
    if (state.sceneId === 'tunnel') {
      vpX = (Math.sin(t * 0.3) * 0.25 + Math.sin(t * 0.17) * 0.15) * sway;
      vpY = (Math.cos(t * 0.23) * 0.22 + Math.sin(t * 0.11) * 0.1) * sway;
    } else if (state.sceneId === 'raymarch') {
      vpX = Math.sin(t * 0.3) * 0.15;
      vpY = Math.sin(t * 0.23) * 0.12;
    }
    this.overlay = {
      sceneId: state.sceneId,
      vpX,
      vpY,
      flySpeed: typeof resolved.flySpeed === 'number' ? resolved.flySpeed : 1,
      beat: this.audioFrame.beatEnv,
      level: this.audioFrame.level,
    };
  }

  // ---- media source ----

  private createMediaTex() {
    if (this.mediaTex) return;
    const gl = this.gl;
    this.mediaTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.mediaTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  }

  async setMediaImage(file: File) {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    await img.decode();
    this.mediaEl = null;
    this.mediaImg = img;
    this.createMediaTex();
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.mediaTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this.mediaAspect = img.naturalWidth / img.naturalHeight;
  }

  async setMediaVideo(file: File) {
    const v = document.createElement('video');
    v.src = URL.createObjectURL(file);
    v.loop = true;
    v.muted = true;
    v.playsInline = true;
    await v.play().catch(() => {});
    this.mediaImg = null;
    this.mediaEl = v;
    this.createMediaTex();
    this.mediaAspect = (v.videoWidth || 16) / (v.videoHeight || 9);
  }

  async setMediaCamera() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    const v = document.createElement('video');
    v.srcObject = stream;
    v.muted = true;
    v.playsInline = true;
    await v.play().catch(() => {});
    this.mediaImg = null;
    this.mediaEl = v;
    this.createMediaTex();
    this.mediaAspect = (v.videoWidth || 16) / (v.videoHeight || 9);
  }

  clearMedia() {
    if (this.mediaEl?.srcObject) {
      (this.mediaEl.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
    }
    this.mediaEl = null;
    this.mediaImg = null;
  }

  private updateMediaTexture() {
    if (!this.mediaEl || !this.mediaTex) return;
    if (this.mediaEl.readyState < 2) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.mediaTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.mediaEl);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this.mediaAspect = (this.mediaEl.videoWidth || 16) / (this.mediaEl.videoHeight || 9);
  }

  // ---- PNG capture at arbitrary supersample ----

  capturePNG(scale: number): Promise<Blob> {
    const gl = this.gl;
    const w = Math.floor(this.canvas.width * scale);
    const h = Math.floor(this.canvas.height * scale);
    const sceneCap = new FBO(gl, w, h, 'rgba16f');
    const outCap = new FBO(gl, w, h, 'rgba8');

    const state = this.getState();
    const entry = getSceneEntry(state.sceneId);
    const resolved = resolveParams(state.params, entry.descriptors, state.modulations, this.audioFrame);
    const pal = getPalette(state.palette.id);
    const ctx: FrameContext = {
      gl,
      time: this.clock,
      dt: 0,
      frame: this.frame,
      width: w,
      height: h,
      params: resolved,
      audio: this.audioFrame,
      palette: { a: pal.a, b: pal.b, c: pal.c, d: pal.d, phase: state.palette.phase + this.cyclePhase },
      nav: this.nav,
      quality: state.quality,
      mediaTex: this.mediaTex,
      mediaAspect: this.mediaAspect,
      targetFbo: sceneCap.fbo,
    };

    this.bloom.resize(w, h);
    sceneCap.bind();
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.scene!.render(ctx);
    const glow = typeof resolved.glow === 'number' ? (resolved.glow as number) : 0.6;
    this.bloom.render(sceneCap.tex, glow, () => outCap.bind());

    const pixels = new Uint8Array(w * h * 4);
    outCap.bind();
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

    // restore bloom to display size
    this.bloom.resize(this.canvas.width, this.canvas.height);

    // Flip Y into a 2D canvas.
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const c2d = c.getContext('2d')!;
    const imgData = c2d.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const src = (h - 1 - y) * w * 4;
      const dst = y * w * 4;
      imgData.data.set(pixels.subarray(src, src + w * 4), dst);
    }
    c2d.putImageData(imgData, 0, 0);

    sceneCap.dispose();
    outCap.dispose();

    return new Promise((resolve) => c.toBlob((b) => resolve(b!), 'image/png'));
  }

  // ---- input ----

  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    if (this.currentSceneId === 'currents') {
      const [bx, by] = this.pointerToScreen(e.clientX, e.clientY);
      this.nav.ballX = bx;
      this.nav.ballY = by;
    }
    try {
      (e.target as Element).setPointerCapture?.(e.pointerId);
    } catch {
      /* synthetic or already-released pointer — capture is best-effort */
    }
  };
  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    const id = this.currentSceneId;
    if (id === 'currents') {
      const [bx, by] = this.pointerToScreen(e.clientX, e.clientY);
      this.nav.ballX = bx;
      this.nav.ballY = by;
      return;
    }
    if (id === 'raymarch') {
      this.nav.yaw -= dx * 0.005;
      this.nav.pitch = Math.max(-1.2, Math.min(1.2, this.nav.pitch + dy * 0.004));
    } else if (id === 'escape' || id === 'folding') {
      const k = 2 / (this.canvas.height * this.nav.zoom);
      this.nav.centerX -= dx * k * this.dpr;
      this.nav.centerY += dy * k * this.dpr;
    }
  };
  private onPointerUp = () => {
    this.dragging = false;
  };
  private onWheel = (e: WheelEvent) => {
    const id = this.currentSceneId;
    if (id === 'escape' || id === 'folding') {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.001);
      this.nav.zoom *= factor;
      this.nav.zoom = Math.max(0.02, Math.min(1e6, this.nav.zoom));
    }
  };

  private attachInput() {
    const c = this.canvas;
    c.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    c.addEventListener('wheel', this.onWheel, { passive: false });
  }
  private detachInput() {
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    c.removeEventListener('wheel', this.onWheel);
  }
}
