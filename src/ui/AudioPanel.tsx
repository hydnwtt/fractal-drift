// Audio panel: source picker, live band meters, sensitivity, modulation routes.

import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { useRenderer } from './EngineContext';
import { descriptorsForScene } from '../scenes/registry';
import type { ModSource } from '../audio/modulation';
import { DEFAULT_ROUTES } from '../store';

const SOURCES: ModSource[] = ['bass', 'mid', 'treble', 'rms', 'beat'];

export function AudioPanel() {
  const renderer = useRenderer();
  const audio = useStore((s) => s.audio);
  const sceneId = useStore((s) => s.sceneId);
  const setAudio = useStore((s) => s.setAudio);
  const addModulation = useStore((s) => s.addModulation);
  const updateModulation = useStore((s) => s.updateModulation);
  const removeModulation = useStore((s) => s.removeModulation);
  const fileRef = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);

  const targets = descriptorsForScene(sceneId).filter((d) => d.modulatable);

  const enableMic = async () => {
    try {
      await renderer.audio.useMic();
      const mods = audio.modulations.length ? audio.modulations : DEFAULT_ROUTES[sceneId];
      setAudio({ enabled: true, source: 'mic', modulations: mods });
      setErr(null);
    } catch (e) {
      setErr('Microphone permission denied.');
    }
  };

  const enableFile = async (file: File) => {
    try {
      await renderer.audio.useFile(file);
      const mods = audio.modulations.length ? audio.modulations : DEFAULT_ROUTES[sceneId];
      setAudio({ enabled: true, source: 'file', modulations: mods });
      setErr(null);
    } catch (e) {
      setErr('Could not load audio file.');
    }
  };

  const disable = () => {
    renderer.audio.stop();
    setAudio({ enabled: false, source: null });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button
          onClick={enableMic}
          className={`rounded px-2 py-1 text-xs ${
            audio.source === 'mic' ? 'bg-cyan-neon/30 text-cyan-100 shadow-neon' : 'bg-white/5 text-white/60'
          }`}
        >
          🎤 Mic
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          className={`rounded px-2 py-1 text-xs ${
            audio.source === 'file' ? 'bg-cyan-neon/30 text-cyan-100 shadow-neon' : 'bg-white/5 text-white/60'
          }`}
        >
          🎵 File
        </button>
        {audio.enabled && (
          <button onClick={disable} className="rounded bg-magenta-neon/20 px-2 py-1 text-xs text-magenta-neon">
            Stop
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && enableFile(e.target.files[0])}
        />
      </div>
      {err && <div className="text-[11px] text-magenta-neon">{err}</div>}

      <Meters />

      <label className="flex items-center gap-2 text-[11px] text-cyan-200/70">
        Sensitivity
        <input
          type="range"
          min={0}
          max={4}
          step={0.01}
          value={audio.gain}
          onChange={(e) => setAudio({ gain: parseFloat(e.target.value) })}
          className="flex-1"
        />
      </label>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] uppercase tracking-wide text-cyan-200/70">Routes</span>
          <button
            onClick={() =>
              addModulation({ source: 'bass', target: targets[0]?.id ?? '', amount: 0.5, mode: 'add' })
            }
            className="rounded bg-white/5 px-2 py-0.5 text-[11px] text-cyan-100 hover:bg-white/10"
          >
            + Add
          </button>
        </div>
        {audio.modulations.map((m, i) => (
          <div key={i} className="flex items-center gap-1 text-[11px]">
            <select
              value={m.source}
              onChange={(e) => updateModulation(i, { source: e.target.value as ModSource })}
              className="rounded bg-black/40 px-1 py-0.5 text-cyan-100"
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <span className="text-white/40">→</span>
            <select
              value={m.target}
              onChange={(e) => updateModulation(i, { target: e.target.value })}
              className="min-w-0 flex-1 rounded bg-black/40 px-1 py-0.5 text-cyan-100"
            >
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <input
              type="number"
              step={0.1}
              value={m.amount}
              onChange={(e) => updateModulation(i, { amount: parseFloat(e.target.value) || 0 })}
              className="w-12 rounded bg-black/40 px-1 py-0.5 text-cyan-100"
            />
            <button onClick={() => removeModulation(i)} className="px-1 text-magenta-neon">
              ✕
            </button>
          </div>
        ))}
        {audio.modulations.length === 0 && (
          <div className="text-[11px] text-white/40">No routes. Enable a source to load defaults.</div>
        )}
      </div>
    </div>
  );
}

function Meters() {
  const renderer = useRenderer();
  const barsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const f = renderer.getAudioFrame();
      const el = barsRef.current;
      if (!el) return;
      const set = (sel: string, v: number) => {
        const bar = el.querySelector<HTMLElement>(sel);
        if (bar) bar.style.width = `${Math.min(100, v * 130)}%`;
      };
      set('[data-b=bass]', f.bass);
      set('[data-b=mid]', f.mid);
      set('[data-b=treble]', f.treble);
      set('[data-b=beat]', f.beatEnv);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [renderer]);
  return (
    <div ref={barsRef} className="flex flex-col gap-1">
      {(['bass', 'mid', 'treble', 'beat'] as const).map((b) => (
        <div key={b} className="flex items-center gap-2">
          <span className="w-10 text-[10px] uppercase text-cyan-200/60">{b}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded bg-white/5">
            <div
              data-b={b}
              className="h-full rounded bg-gradient-to-r from-cyan-neon to-magenta-neon"
              style={{ width: '0%' }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
