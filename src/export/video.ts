// WebM video export via canvas.captureStream() + MediaRecorder. Captures at
// display resolution in real time (true offline hi-res render is a desktop
// stretch goal, see spec §13).

import { downloadBlob, stamp } from './png';

export class VideoRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startTime = 0;
  private maxMs: number;
  private timer = 0;
  onStop?: () => void;

  constructor(maxSeconds = 120) {
    this.maxMs = maxSeconds * 1000;
  }

  static isSupported() {
    return typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
  }

  private pickMime(): string {
    const candidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    for (const c of candidates) {
      if (MediaRecorder.isTypeSupported(c)) return c;
    }
    return 'video/webm';
  }

  start(canvas: HTMLCanvasElement, fps = 60) {
    const stream = canvas.captureStream(fps);
    const mimeType = this.pickMime();
    this.chunks = [];
    this.recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.recorder.onstop = () => {
      const blob = new Blob(this.chunks, { type: 'video/webm' });
      downloadBlob(blob, `fractal-drift-${stamp()}.webm`);
      this.onStop?.();
    };
    this.recorder.start(100);
    this.startTime = performance.now();
    // auto-stop guard
    this.timer = window.setTimeout(() => this.stop(), this.maxMs);
  }

  stop() {
    clearTimeout(this.timer);
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
    this.recorder = null;
  }

  get recording() {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  elapsed(): number {
    return this.recording ? (performance.now() - this.startTime) / 1000 : 0;
  }
}
