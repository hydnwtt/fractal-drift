// Preset bar: starter library, share link, randomizer + mutator.

import { useState } from 'react';
import { useStore } from '../store';
import { LIBRARY } from '../presets/library';
import { applyPreset, buildShareUrl, stateToPreset } from '../presets/serialize';
import { surprise, mutate } from '../presets/mutate';

export function PresetBar() {
  const sceneId = useStore((s) => s.sceneId);
  const setParams = useStore((s) => s.setParams);
  const setPalette = useStore((s) => s.setPalette);
  const params = useStore((s) => s.params);
  const [copied, setCopied] = useState(false);

  const presets = LIBRARY[sceneId] ?? [];

  const onShare = async () => {
    const preset = stateToPreset(useStore.getState());
    const url = buildShareUrl(preset);
    history.replaceState(null, '', url);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — URL is still in the address bar */
    }
  };

  const onSurprise = () => {
    const { params: p, paletteId } = surprise(sceneId);
    setParams(p);
    setPalette(paletteId);
  };

  const onMutate = () => {
    setParams(mutate(sceneId, params, 0.25));
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1">
        {presets.map((p) => (
          <button
            key={p.name}
            onClick={() => applyPreset(p)}
            className="rounded bg-white/5 px-2 py-0.5 text-[11px] text-cyan-100 hover:bg-white/10"
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="flex gap-1">
        <button
          onClick={onSurprise}
          className="flex-1 rounded bg-gradient-to-r from-cyan-neon/30 to-magenta-neon/30 px-2 py-1 text-xs text-white hover:brightness-125"
        >
          ✨ Surprise
        </button>
        <button
          onClick={onMutate}
          className="flex-1 rounded bg-white/5 px-2 py-1 text-xs text-cyan-100 hover:bg-white/10"
          title="Mutate current (M)"
        >
          🧬 Mutate
        </button>
        <button
          onClick={onShare}
          className="flex-1 rounded bg-white/5 px-2 py-1 text-xs text-cyan-100 hover:bg-white/10"
        >
          {copied ? '✓ Copied' : '🔗 Share'}
        </button>
      </div>
    </div>
  );
}
