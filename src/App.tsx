import { useEffect, useRef, useState } from 'react';
import { Renderer, type RenderSnapshot } from './engine/Renderer';
import { useStore } from './store';
import { EngineContext } from './ui/EngineContext';
import { Panel } from './ui/Panel';
import { Rider } from './overlay/Rider';
import { exportPNG } from './export/png';
import { applyPreset, readHashPreset } from './presets/serialize';
import { SCENES } from './scenes/registry';
import { mutate } from './presets/mutate';

function snapshot(): RenderSnapshot {
  const s = useStore.getState();
  return {
    sceneId: s.sceneId,
    playing: s.playing,
    params: s.params,
    palette: s.palette,
    audioGain: s.audio.gain,
    modulations: s.audio.enabled ? s.audio.modulations : [],
    quality: s.quality,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [renderer, setRenderer] = useState<Renderer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uiHidden = useStore((s) => s.uiHidden);

  // Create the renderer once.
  useEffect(() => {
    const canvas = canvasRef.current!;
    let r: Renderer;
    try {
      r = new Renderer(canvas, snapshot);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }

    // Load a shared preset from the URL hash, if present.
    const hashPreset = readHashPreset();
    if (hashPreset) applyPreset(hashPreset);

    r.setQuality(useStore.getState().quality);
    const ro = new ResizeObserver(() => {
      r.resize(window.innerWidth, window.innerHeight);
    });
    ro.observe(document.body);
    r.resize(window.innerWidth, window.innerHeight);
    r.start();
    if (import.meta.env.DEV) (window as any).__fd = r; // debug handle in dev only
    setRenderer(r);

    return () => {
      ro.disconnect();
      r.dispose();
    };
  }, []);

  // Keyboard shortcuts.
  useEffect(() => {
    if (!renderer) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const s = useStore.getState();
      switch (e.key) {
        case ' ':
          e.preventDefault();
          s.togglePlay();
          break;
        case 'h':
        case 'H':
          s.setUiHidden(!s.uiHidden);
          break;
        case 's':
        case 'S':
          exportPNG(renderer, 2);
          break;
        case 'r':
        case 'R':
          window.dispatchEvent(new Event('fd-toggle-record'));
          break;
        case 'm':
        case 'M':
          s.setParams(mutate(s.sceneId, s.params, 0.25));
          break;
        case 'ArrowLeft':
          s.stepPalette(-1);
          break;
        case 'ArrowRight':
          s.stepPalette(1);
          break;
        case 'f':
        case 'F':
          toggleFullscreen();
          break;
        default:
          if (e.key >= '1' && e.key <= '9') {
            const i = parseInt(e.key) - 1;
            if (SCENES[i]) s.setScene(SCENES[i].id);
          }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [renderer]);

  if (error) {
    return (
      <div
        className="flex h-full w-full items-center justify-center p-8"
        style={{ background: 'var(--c98-teal)' }}
      >
        <div className="win-window" style={{ maxWidth: 420 }}>
          <div className="win-titlebar">
            <img src={`${import.meta.env.BASE_URL}icons/msg_warning.png`} alt="" width={16} height={16} style={{ imageRendering: 'pixelated' }} />
            <span className="win-caption">Fractal Drift</span>
            <button className="win-caption-btn" aria-label="close">✕</button>
          </div>
          <div className="flex gap-3" style={{ padding: 16 }}>
            <img
              src={`${import.meta.env.BASE_URL}icons/msg_warning.png`}
              alt=""
              width={32}
              height={32}
              style={{ imageRendering: 'pixelated', flex: '0 0 auto' }}
            />
            <div className="win-well" style={{ flex: 1 }}>
              <p style={{ margin: 0 }}>
                This visualizer needs <strong>WebGL2</strong>, which isn’t available here.
              </p>
              <p style={{ margin: '8px 0 0', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{error}</p>
              <p style={{ margin: '8px 0 0' }}>
                Try a recent Chrome, Edge, Firefox, or Safari with hardware acceleration enabled.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <EngineContext.Provider value={renderer}>
      <div
        className="relative h-full w-full overflow-hidden bg-black"
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).tagName === 'CANVAS') toggleFullscreen();
        }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />

        {renderer && !uiHidden && (
          <div className="absolute left-3 top-3 bottom-3 z-10">
            <Panel />
          </div>
        )}

        {renderer && <Rider />}

        {uiHidden && (
          <button
            onClick={() => useStore.getState().setUiHidden(false)}
            className="win-btn absolute right-3 top-3 z-20"
            title="Show UI (H)"
          >
            <img
              src={`${import.meta.env.BASE_URL}icons/channels.png`}
              alt=""
              width={16}
              height={16}
              style={{ imageRendering: 'pixelated' }}
            />
            Controls
          </button>
        )}
      </div>
    </EngineContext.Provider>
  );
}

function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
}
