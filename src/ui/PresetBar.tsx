// Preset bar: starter library, share link, randomizer + mutator.

import { useState } from 'react';
import { useStore } from '../store';
import { LIBRARY } from '../presets/library';
import { applyPreset, buildShareUrl, stateToPreset } from '../presets/serialize';
import { surprise, mutate } from '../presets/mutate';
import { Button, Icon } from './retro/Win98';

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
          <Button key={p.name} size="sm" onClick={() => applyPreset(p)}>
            {p.name}
          </Button>
        ))}
      </div>
      <div className="flex gap-1">
        <Button className="flex-1" onClick={onSurprise}>
          <Icon name="joystick" /> Surprise
        </Button>
        <Button className="flex-1" onClick={onMutate} title="Mutate current (M)">
          <Icon name="settings_gear" /> Mutate
        </Button>
        <Button className="flex-1" onClick={onShare}>
          <Icon name="world" /> {copied ? 'Copied' : 'Share'}
        </Button>
      </div>
    </div>
  );
}
