// Export bar: PNG (1x/2x/4x supersample) + WebM record with elapsed time.

import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { useRenderer } from './EngineContext';
import { exportPNG } from '../export/png';
import { VideoRecorder } from '../export/video';

export function ExportBar() {
  const renderer = useRenderer();
  const recording = useStore((s) => s.recording);
  const setRecording = useStore((s) => s.setRecording);
  const [scale, setScale] = useState(2);
  const [elapsed, setElapsed] = useState(0);
  const recRef = useRef<VideoRecorder | null>(null);

  useEffect(() => {
    if (!recording) return;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      setElapsed(recRef.current?.elapsed() ?? 0);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [recording]);

  useEffect(() => {
    const handler = () => toggleRecord();
    window.addEventListener('fd-toggle-record', handler);
    return () => window.removeEventListener('fd-toggle-record', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  const toggleRecord = () => {
    if (recording) {
      recRef.current?.stop();
      return;
    }
    if (!VideoRecorder.isSupported()) {
      alert('Video recording is not supported in this browser.');
      return;
    }
    const rec = new VideoRecorder(120);
    rec.onStop = () => {
      setRecording(false);
      recRef.current = null;
    };
    recRef.current = rec;
    rec.start(renderer.canvas, 60);
    setRecording(true);
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => exportPNG(renderer, scale)}
        className="rounded bg-white/5 px-2 py-1 text-xs text-cyan-100 hover:bg-white/10"
        title="Save PNG (S)"
      >
        📷 PNG
      </button>
      <select
        value={scale}
        onChange={(e) => setScale(parseInt(e.target.value))}
        className="rounded bg-black/40 px-1 py-1 text-xs text-cyan-100"
      >
        <option value={1}>1×</option>
        <option value={2}>2×</option>
        <option value={4}>4×</option>
      </select>
      <button
        onClick={toggleRecord}
        className={`rounded px-2 py-1 text-xs ${
          recording ? 'bg-magenta-neon/30 text-magenta-neon shadow-neon-magenta' : 'bg-white/5 text-cyan-100 hover:bg-white/10'
        }`}
        title="Record WebM (R)"
      >
        {recording ? `⏺ ${elapsed.toFixed(0)}s` : '⏺ Record'}
      </button>
    </div>
  );
}
