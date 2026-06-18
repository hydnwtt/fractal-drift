// The control panel, skinned as a Win9x application window: gradient title bar
// with caption buttons, a menu strip, a scrollable silver body of group-box
// sections (scene tabs, generated param controls, palette, audio, presets,
// rider/quality), and a sunken status bar. The fractal render is untouched.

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
import { Button, Fieldset, Icon, StatusBar } from './retro/Win98';
import type { Quality } from '../engine/types';

export function Panel() {
  const sceneId = useStore((s) => s.sceneId);
  const playing = useStore((s) => s.playing);
  const entry = getSceneEntry(sceneId);
  const descs = descriptorsForScene(sceneId);

  // group descriptors by `group`
  const groups: Record<string, typeof descs> = {};
  for (const d of descs) {
    const g = d.group ?? 'Params';
    (groups[g] ??= []).push(d);
  }

  return (
    <div className="win-window flex h-full flex-col" style={{ width: 340 }}>
      <TitleBar />
      <MenuStrip />

      <div className="win-scroll flex flex-1 flex-col gap-2 overflow-y-auto" style={{ padding: 6, background: 'var(--surface-chrome)' }}>
        <SceneTabs />
        <div className="win-well">{entry.description}</div>

        <Section title="Source / Media" icon="camera3" defaultOpen>
          <MediaControls />
        </Section>

        {Object.entries(groups).map(([g, list]) => (
          <Section key={g} title={g} icon="settings_gear" defaultOpen={g === 'Fractal' || g === 'Motion' || g === 'Sim'}>
            {list.map((d) => (
              <Control key={d.id} desc={d} />
            ))}
          </Section>
        ))}

        <Section title="Palette" icon="paint_file" defaultOpen>
          <PaletteBar />
        </Section>

        <Section title="Audio — Dancing Flames" icon="multimedia">
          <AudioPanel />
        </Section>

        <Section title="Presets" icon="directory_closed" defaultOpen>
          <PresetBar />
        </Section>

        <Section title="Rider & Quality" icon="joystick">
          <RiderQuality />
        </Section>

        <Section title="Export" icon="cd_audio_cd" defaultOpen>
          <ExportBar />
        </Section>
      </div>

      <StatusBar
        segments={[
          { label: entry.label, icon: 'multimedia' },
          { label: playing ? 'Running' : 'Paused', grow: true },
          { label: `${descs.length} object(s)` },
        ]}
      />
    </div>
  );
}

function TitleBar() {
  const setUiHidden = useStore((s) => s.setUiHidden);
  return (
    <div className="win-titlebar">
      <Icon name="channels" size={16} />
      <span className="win-caption">Fractal Drift</span>
      <div className="flex" style={{ gap: 2 }}>
        <button className="win-caption-btn" onClick={() => setUiHidden(true)} aria-label="minimize">
          <span style={{ width: 6, height: 2, background: 'var(--c98-black)', marginTop: 5 }} />
        </button>
        <button className="win-caption-btn" onClick={() => setUiHidden(true)} aria-label="close">
          ✕
        </button>
      </div>
    </div>
  );
}

function MenuStrip() {
  const playing = useStore((s) => s.playing);
  const togglePlay = useStore((s) => s.togglePlay);
  return (
    <div className="win-menubar" style={{ justifyContent: 'space-between' }}>
      <div className="flex">
        <span className="win-menu-item"><u>F</u>ile</span>
        <span className="win-menu-item"><u>E</u>dit</span>
        <span className="win-menu-item"><u>V</u>iew</span>
        <span className="win-menu-item"><u>H</u>elp</span>
      </div>
      <Button size="sm" onClick={togglePlay} title="Play/Pause (Space)">
        {playing ? '❚❚ Pause' : '► Play'}
      </Button>
    </div>
  );
}

function Section({
  title,
  icon,
  children,
  defaultOpen = false,
}: {
  title: string;
  icon?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Fieldset legend={title} icon={icon} collapsible open={open} onToggle={() => setOpen((o) => !o)}>
      <div className="flex flex-col gap-1" style={{ marginTop: 4 }}>
        {children}
      </div>
    </Fieldset>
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
        {PALETTES.map((p) => {
          const on = paletteId === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setPalette(p.id)}
              title={p.label}
              style={{
                height: 26,
                border: 'none',
                padding: on ? 2 : 0,
                boxShadow: 'var(--bevel-field)',
                background: 'var(--c98-white)',
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  display: 'block',
                  height: '100%',
                  background: paletteGradient(p.id),
                  outline: on ? 'var(--focus-outline)' : 'none',
                }}
              />
            </button>
          );
        })}
      </div>
      <label className="flex items-center gap-2" style={{ fontSize: 11 }}>
        <span style={{ width: 40 }}>Cycle</span>
        <input
          type="range"
          className="win-slider"
          min={0}
          max={2}
          step={0.01}
          value={cycleSpeed}
          onChange={(e) => setCycleSpeed(parseFloat(e.target.value))}
          style={{ flex: 1 }}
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
    return <div style={{ fontSize: 11, color: 'var(--c98-gray)' }}>This scene has no external media source.</div>;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1">
        <Button
          size="sm"
          active={source === 'procedural'}
          onClick={() => {
            renderer.clearMedia();
            setParam('source', 'procedural');
            setStatus('Procedural');
          }}
        >
          Procedural
        </Button>
        <Button size="sm" active={source === 'image'} onClick={() => imgRef.current?.click()}>
          Image
        </Button>
        <Button size="sm" active={source === 'video'} onClick={() => vidRef.current?.click()}>
          Video
        </Button>
        <Button
          size="sm"
          active={source === 'camera'}
          onClick={async () => {
            try {
              await renderer.setMediaCamera();
              setParam('source', 'camera');
              setStatus('Camera live');
            } catch {
              setStatus('Camera blocked');
            }
          }}
        >
          Camera
        </Button>
      </div>
      {status && <div style={{ fontSize: 11, color: 'var(--c98-navy)' }}>{status}</div>}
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
        <Button active={rider.enabled} onClick={() => setRider(!rider.enabled)}>
          Rider {rider.enabled ? 'On' : 'Off'}
        </Button>
        <select
          className="win-select"
          value={rider.skin}
          onChange={(e) => setRiderSkin(e.target.value)}
        >
          {SKINS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <span style={{ fontSize: 11, width: 50 }}>Quality</span>
        {(['low', 'medium', 'high'] as Quality[]).map((q) => (
          <Button
            key={q}
            size="sm"
            active={quality === q}
            onClick={() => {
              setQuality(q);
              renderer.setQuality(q);
            }}
          >
            {q}
          </Button>
        ))}
      </div>
    </div>
  );
}
