// Web Audio analysis: mic or file source -> AnalyserNode -> bands + beat.
// Produces an AudioFrame each render frame (see engine/types).

import type { AudioFrame } from '../engine/types';

type Source = 'mic' | 'file' | null;

// Attack/decay envelope follower.
class Env {
  value = 0;
  constructor(public attack = 0.5, public decay = 0.12) {}
  update(target: number) {
    const k = target > this.value ? this.attack : this.decay;
    this.value += (target - this.value) * k;
    return this.value;
  }
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private srcNode: AudioNode | null = null;
  private mediaEl: HTMLAudioElement | null = null;
  private micStream: MediaStream | null = null;

  private freq = new Uint8Array(0);
  private source: Source = null;
  private _gain = 1;

  private bassEnv = new Env(0.6, 0.1);
  private midEnv = new Env(0.6, 0.12);
  private trebleEnv = new Env(0.6, 0.14);
  private rmsEnv = new Env(0.5, 0.1);

  // Beat detection state.
  private bassHistory: number[] = [];
  private beatEnv = 0;
  private beatCooldown = 0;

  get currentSource(): Source {
    return this.source;
  }

  get sampleRate(): number {
    return this.ctx?.sampleRate ?? 44100;
  }

  private ensureContext() {
    if (this.ctx) return;
    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new Ctor();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.7;
    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.value = this._gain;
    this.gainNode.connect(this.analyser);
    this.freq = new Uint8Array(this.analyser.frequencyBinCount);
  }

  setGain(g: number) {
    this._gain = g;
    if (this.gainNode) this.gainNode.gain.value = g;
  }

  async useMic(): Promise<void> {
    this.ensureContext();
    await this.ctx!.resume();
    this.disconnectSource();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.micStream = stream;
    const src = this.ctx!.createMediaStreamSource(stream);
    src.connect(this.gainNode!);
    this.srcNode = src;
    this.source = 'mic';
  }

  async useFile(file: File): Promise<HTMLAudioElement> {
    this.ensureContext();
    await this.ctx!.resume();
    this.disconnectSource();
    const url = URL.createObjectURL(file);
    const el = new Audio(url);
    el.loop = true;
    el.crossOrigin = 'anonymous';
    this.mediaEl = el;
    const src = this.ctx!.createMediaElementSource(el);
    src.connect(this.gainNode!);
    // Also route to speakers so the user hears it.
    this.gainNode!.connect(this.ctx!.destination);
    this.srcNode = src;
    this.source = 'file';
    await el.play().catch(() => {});
    return el;
  }

  private disconnectSource() {
    if (this.srcNode) {
      try {
        this.srcNode.disconnect();
      } catch {
        /* noop */
      }
      this.srcNode = null;
    }
    if (this.mediaEl) {
      this.mediaEl.pause();
      this.mediaEl = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    // Disconnect destination route if present (file mode adds it).
    try {
      this.gainNode?.disconnect(this.ctx!.destination);
    } catch {
      /* noop */
    }
  }

  stop() {
    this.disconnectSource();
    this.source = null;
  }

  // Map a frequency range (Hz) to summed normalized energy.
  private bandEnergy(loHz: number, hiHz: number): number {
    if (!this.analyser) return 0;
    const nyquist = this.sampleRate / 2;
    const bins = this.freq.length;
    const lo = Math.max(0, Math.floor((loHz / nyquist) * bins));
    const hi = Math.min(bins - 1, Math.ceil((hiHz / nyquist) * bins));
    let sum = 0;
    for (let i = lo; i <= hi; i++) sum += this.freq[i];
    const count = Math.max(1, hi - lo + 1);
    return sum / count / 255;
  }

  /** Sample the analyser and produce a smoothed AudioFrame. */
  sample(dt: number): AudioFrame {
    if (!this.analyser || !this.source) {
      return {
        enabled: false,
        bass: 0,
        mid: 0,
        treble: 0,
        rms: 0,
        level: 0,
        beat: false,
        beatEnv: 0,
      };
    }
    this.analyser.getByteFrequencyData(this.freq);

    const bassRaw = this.bandEnergy(20, 250);
    const midRaw = this.bandEnergy(250, 2000);
    const trebleRaw = this.bandEnergy(2000, 16000);
    const rmsRaw = this.bandEnergy(20, 16000);

    const bass = this.bassEnv.update(bassRaw);
    const mid = this.midEnv.update(midRaw);
    const treble = this.trebleEnv.update(trebleRaw);
    const rms = this.rmsEnv.update(rmsRaw);

    // Beat detection: compare current bass against running average.
    this.bassHistory.push(bassRaw);
    if (this.bassHistory.length > 43) this.bassHistory.shift();
    const avg =
      this.bassHistory.reduce((a, b) => a + b, 0) / Math.max(1, this.bassHistory.length);
    let beat = false;
    this.beatCooldown = Math.max(0, this.beatCooldown - dt);
    if (bassRaw > avg * 1.35 && bassRaw > 0.12 && this.beatCooldown === 0) {
      beat = true;
      this.beatEnv = 1;
      this.beatCooldown = 0.12; // debounce ~120ms
    }
    this.beatEnv = Math.max(0, this.beatEnv - dt * 3.5);

    return {
      enabled: true,
      bass,
      mid,
      treble,
      rms,
      level: rms,
      beat,
      beatEnv: this.beatEnv,
    };
  }
}
