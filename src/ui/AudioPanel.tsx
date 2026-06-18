// Audio panel: source picker, live band meters, sensitivity, modulation routes.

import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { useRenderer } from './EngineContext';
import { descriptorsForScene } from '../scenes/registry';
import type { ModSource } from '../audio/modulation';
import { DEFAULT_ROUTES } from '../store';
import { Button, Icon } from './retro/Win98';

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
      <div className="flex items-center gap-1">
        <Button active={audio.source === 'mic'} onClick={enableMic}>
          <Icon name="modem" /> Mic
        </Button>
        <Button active={audio.source === 'file'} onClick={() => fileRef.current?.click()}>
          <Icon name="multimedia" /> File
        </Button>
        {audio.enabled && (
          <Button onClick={disable}>Stop</Button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && enableFile(e.target.files[0])}
        />
      </div>
      {err && (
        <div className="win-status-cell" style={{ color: 'var(--text-danger, #aa0000)', gap: 4 }}>
          <Icon name="msg_warning" /> {err}
        </div>
      )}

      <Meters />

      <label className="flex items-center gap-2" style={{ fontSize: 11 }}>
        <span style={{ width: 64 }}>Sensitivity</span>
        <input
          type="range"
          className="win-slider"
          min={0}
          max={4}
          step={0.01}
          value={audio.gain}
          onChange={(e) => setAudio({ gain: parseFloat(e.target.value) })}
          style={{ flex: 1 }}
        />
      </label>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span style={{ fontSize: 11 }}>Routes</span>
          <Button
            size="sm"
            onClick={() =>
              addModulation({ source: 'bass', target: targets[0]?.id ?? '', amount: 0.5, mode: 'add' })
            }
          >
            + Add
          </Button>
        </div>
        {audio.modulations.map((m, i) => (
          <div key={i} className="flex items-center gap-1" style={{ fontSize: 11 }}>
            <select
              className="win-select"
              value={m.source}
              onChange={(e) => updateModulation(i, { source: e.target.value as ModSource })}
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <span style={{ color: 'var(--c98-gray)' }}>→</span>
            <select
              className="win-select min-w-0 flex-1"
              value={m.target}
              onChange={(e) => updateModulation(i, { target: e.target.value })}
            >
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <input
              type="number"
              className="win-number"
              step={0.1}
              value={m.amount}
              onChange={(e) => updateModulation(i, { amount: parseFloat(e.target.value) || 0 })}
              style={{ width: 48 }}
            />
            <Button size="sm" onClick={() => removeModulation(i)} aria-label="remove route">
              ✕
            </Button>
          </div>
        ))}
        {audio.modulations.length === 0 && (
          <div style={{ fontSize: 11, color: 'var(--c98-gray)' }}>
            No routes. Enable a source to load defaults.
          </div>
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
          <span style={{ width: 40, fontSize: 11, textTransform: 'uppercase' }}>{b}</span>
          <div className="win-meter-track" style={{ flex: 1 }}>
            <div data-b={b} className="win-meter-fill" />
          </div>
        </div>
      ))}
    </div>
  );
}
