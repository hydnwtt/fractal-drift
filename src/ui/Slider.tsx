// A single control generated from a ParamDescriptor — the UI half of the
// "ParamDescriptor is the single source of truth" contract. Skinned as Win9x
// chrome: a trackbar slider, beveled toggle, sunken combo, and number fields.

import type { ParamDescriptor, ParamValue } from '../engine/types';
import { useStore } from '../store';
import { Button } from './retro/Win98';

export function Control({ desc }: { desc: ParamDescriptor }) {
  const value = useStore((s) => s.params[desc.id]);
  const setParam = useStore((s) => s.setParam);
  const modulated = useStore(
    (s) => s.audio.enabled && s.audio.modulations.some((m) => m.target === desc.id),
  );

  const set = (v: ParamValue) => setParam(desc.id, v);

  return (
    <div className="flex flex-col gap-1 py-1">
      <div className="flex items-center justify-between" style={{ fontSize: 11, color: 'var(--text-body)' }}>
        <span className="flex items-center gap-1">
          {desc.label}
          {modulated && (
            <span title="audio-modulated" style={{ color: 'var(--c98-navy)', fontWeight: 700 }}>
              ●
            </span>
          )}
        </span>
        {(desc.kind === 'float' || desc.kind === 'int') && (
          <span className="win-field tabular-nums" style={{ padding: '0 4px', minWidth: 44, textAlign: 'right' }}>
            {typeof value === 'number' ? value.toFixed(desc.kind === 'int' ? 0 : 2) : ''}
          </span>
        )}
      </div>
      {renderInput(desc, value, set)}
    </div>
  );
}

function renderInput(desc: ParamDescriptor, value: ParamValue, set: (v: ParamValue) => void) {
  switch (desc.kind) {
    case 'float':
    case 'int':
      return (
        <input
          type="range"
          className="win-slider"
          min={desc.min}
          max={desc.max}
          step={desc.step ?? (desc.kind === 'int' ? 1 : 0.01)}
          value={typeof value === 'number' ? value : 0}
          onChange={(e) => set(parseFloat(e.target.value))}
        />
      );
    case 'bool':
      return (
        <Button active={!!value} size="sm" className="self-start" onClick={() => set(!value)}>
          {value ? 'On' : 'Off'}
        </Button>
      );
    case 'enum':
      return (
        <select
          className="win-select"
          value={String(value)}
          onChange={(e) => set(e.target.value)}
        >
          {desc.options!.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    case 'vec2': {
      const v = Array.isArray(value) ? value : [0, 0];
      return (
        <div className="flex gap-2">
          {[0, 1].map((i) => (
            <input
              key={i}
              type="number"
              className="win-number"
              style={{ width: '100%' }}
              step={0.01}
              value={v[i]}
              onChange={(e) => {
                const nv: [number, number] = [v[0], v[1]];
                nv[i] = parseFloat(e.target.value) || 0;
                set(nv);
              }}
            />
          ))}
        </div>
      );
    }
    default:
      return null;
  }
}
