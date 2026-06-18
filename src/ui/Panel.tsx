// The glassmorphic synth console: scene tabs, generated param controls, palette
// bar, audio panel, preset bar, export bar, plus rider/quality/media controls.

import { useRef, useState } from 'react';
import { useStore } from '../store';
import { useRenderer } from './EngineContext';
import { descriptorsForScene, getSceneEntry } from '../scenes/registry';
import { Control } from './Slider';
import { SceneTabs } from './SceneTabs';
import { AudioPanel } from './AudioPanel';
import { PresetBar } from './PresetBar';
import { ExportBar } from './ExportBar';
import { PALETTES, getPalette } from '../palette/cosine';
import { SKINS } from '../overlay/Rider';
import type { Quality } from '../engine/types';

export function Panel() {
  const sceneId = useStore((s) => s.sceneId);
  const entry = getSceneEntry(sceneId);
  const descs = descriptorsForScene(sceneId);

  // group descriptors by `group`
  const groups: Record<string, typeof descs> = {};
  for (const d of descs) {
    const g = d.group ?? 'Params';
    (groups[g] ??= []).push(d);
  }

  return (
    <div className="glass scanlines scrollbar-thin flex h-full w-[330px] flex-col gap-3 overflow-y-auto rounded-lg p-3 font-mono text-white">
      <Header />
      <SceneTabs />
      <p className="border-l-2 border-magenta-neon/50 pl-2 text-[11px] leading-snug text-cyan-100/55">
        {entry.description}
      </p>

      <Section title="Source / Media" defaultOpen>
        <MediaControls />
      </Section>

      {Object.entries(groups).map(([g, list]) => (
        <Section key={g} title={g} defaultOpen={g === 'Fractal' || g === 'Motion' || g === 'Sim'}>
          {list.map((d) => (
            <Control key={d.id} desc={d} />
          ))}
        </Section>
      ))}

      <Section title="Palette" defaultOpen>
        <PaletteBar />
      </Section>

      <Section title="Audio — Dancing Flames">
        <AudioPanel />
      </Section>

      <Section title="Presets" defaultOpen>
        <PresetBar />
      </Section>

      <Section title="Rider & Quality">
        <RiderQuality />
      </Section>

      <div className="mt-auto border-t border-white/10 pt-2">
        <ExportBar />
      </div>
    </div>
  );
}

function Header() {
  const playing = useStore((s) => s.playing);
  const togglePlay = useStore((s) => s.togglePlay);
  const setUiHidden = useStore((s) => s.setUiHidden);
  return (
    <div className="flex items-center justify-between">
      <h1 className="brand text-base">FRACTAL DRIFT</h1>
      <div className="flex gap-1">
        <button
          onClick={togglePlay}
          className="rounded-sm border border-cyan-neon/40 bg-cyan-neon/10 px-2 py-1 text-xs text-cyan-100 shadow-neon transition hover:bg-cyan-neon/20"
          title="Play/Pause (Space)"
        >
          {playing ? '⏸' : '▶'}
        </button>
        <button
          onClick={() => setUiHidden(true)}
          className="rounded-sm border border-magenta-neon/40 bg-magenta-neon/10 px-2 py-1 text-xs text-magenta-neon transition hover:bg-magenta-neon/20"
          title="Hide UI (H)"
        >
          ⤫
        </button>
      </div>
    </div>
  );
}

function Section({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-sm border border-white/5 bg-black/30 p-2">
      <button
        onClick={() => setOpen((o) => !o)}
        className="section-label flex w-full items-center justify-between text-[11px] font-semibold uppercase text-cyan-200/85"
      >
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-[3px] bg-magenta-neon shadow-neon-magenta" />
          {title}
        </span>
        <span className="text-magenta-neon/70">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="mt-2 flex flex-col gap-1">{children}</div>}
    </div>
  );
}

function PaletteBar() {
  const paletteId = useStore((s) => s.palette.id);
  const cycleSpeed = useStore((s) => s.palette.cycleSpeed);
  const setPalette = useStore((s) => s.setPalette);
  const setCycleSpeed = useStore((s) => s.setCycleSpeed);
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-1">
        {PALETTES.map((p) => (
          <button
            key={p.id}
            onClick={() => setPalette(p.id)}
            title={p.label}
            className={`h-7 rounded ${paletteId === p.id ? 'ring-2 ring-cyan-neon' : 'ring-1 ring-white/10'}`}
            style={{ background: paletteGradient(p.id) }}
          />
        ))}
      </div>
      <label className="flex items-center gap-2 text-[11px] text-cyan-200/70">
        Cycle
        <input
          type="range"
          min={0}
          max={2}
          step={0.01}
          value={cycleSpeed}
          onChange={(e) => setCycleSpeed(parseFloat(e.target.value))}
          className="flex-1"
        />
      </label>
    </div>
  );
}

function paletteGradient(id: string): string {
  const p = getPalette(id);
  const stops: string[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const r = p.a[0] + p.b[0] * Math.cos(2 * Math.PI * (p.c[0] * t + p.d[0]));
    const g = p.a[1] + p.b[1] * Math.cos(2 * Math.PI * (p.c[1] * t + p.d[1]));
    const b = p.a[2] + p.b[2] * Math.cos(2 * Math.PI * (p.c[2] * t + p.d[2]));
    const to255 = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 255);
    stops.push(`rgb(${to255(r)},${to255(g)},${to255(b)}) ${Math.round(t * 100)}%`);
  }
  return `linear-gradient(90deg, ${stops.join(',')})`;
}

function MediaControls() {
  const renderer = useRenderer();
  const sceneId = useStore((s) => s.sceneId);
  const source = useStore((s) => s.params['source']);
  const setParam = useStore((s) => s.setParam);
  const imgRef = useRef<HTMLInputElement>(null);
  const vidRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string>('');

  if (sceneId !== 'kaleido' && sceneId !== 'tunnel') {
    return <div className="text-[11px] text-white/40">This scene has no external media source.</div>;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1">
        <button
          onClick={() => {
            renderer.clearMedia();
            setParam('source', 'procedural');
            setStatus('Procedural');
          }}
          className={btn(source === 'procedural')}
        >
          Procedural
        </button>
        <button onClick={() => imgRef.current?.click()} className={btn(source === 'image')}>
          Image
        </button>
        <button onClick={() => vidRef.current?.click()} className={btn(source === 'video')}>
          Video
        </button>
        <button
          onClick={async () => {
            try {
              await renderer.setMediaCamera();
              setParam('source', 'camera');
              setStatus('Camera live');
            } catch {
              setStatus('Camera blocked');
            }
          }}
          className={btn(source === 'camera')}
        >
          Camera
        </button>
      </div>
      {status && <div className="text-[11px] text-cyan-200/60">{status}</div>}
      <input
        ref={imgRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          await renderer.setMediaImage(f);
          setParam('source', 'image');
          setStatus(`Image: ${f.name}`);
        }}
      />
      <input
        ref={vidRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          await renderer.setMediaVideo(f);
          setParam('source', 'video');
          setStatus(`Video: ${f.name}`);
        }}
      />
    </div>
  );
}

function btn(active: boolean) {
  return `rounded-sm border px-2 py-0.5 text-[11px] uppercase tracking-wide transition ${
    active
      ? 'border-cyan-neon/60 bg-cyan-neon/20 text-cyan-100 shadow-neon'
      : 'border-white/10 bg-white/5 text-white/55 hover:border-magenta-neon/40 hover:text-cyan-100'
  }`;
}

function RiderQuality() {
  const rider = useStore((s) => s.rider);
  const setRider = useStore((s) => s.setRider);
  const setRiderSkin = useStore((s) => s.setRiderSkin);
  const quality = useStore((s) => s.quality);
  const setQuality = useStore((s) => s.setQuality);
  const renderer = useRenderer();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button
          onClick={() => setRider(!rider.enabled)}
          className={btn(rider.enabled)}
        >
          Rider {rider.enabled ? 'On' : 'Off'}
        </button>
        <select
          value={rider.skin}
          onChange={(e) => setRiderSkin(e.target.value)}
          className="rounded bg-black/40 px-2 py-1 text-xs text-cyan-100"
        >
          {SKINS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-cyan-200/70">Quality</span>
        {(['low', 'medium', 'high'] as Quality[]).map((q) => (
          <button
            key={q}
            onClick={() => {
              setQuality(q);
              renderer.setQuality(q);
            }}
            className={btn(quality === q)}
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}
