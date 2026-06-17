// A single control generated from a ParamDescriptor — the UI half of the
// "ParamDescriptor is the single source of truth" contract.

import type { ParamDescriptor, ParamValue } from '../engine/types';
import { useStore } from '../store';

export function Control({ desc }: { desc: ParamDescriptor }) {
  const value = useStore((s) => s.params[desc.id]);
  const setParam = useStore((s) => s.setParam);
  const modulated = useStore(
    (s) => s.audio.enabled && s.audio.modulations.some((m) => m.target === desc.id),
  );

  const set = (v: ParamValue) => setParam(desc.id, v);

  return (
    <div className="flex flex-col gap-1 py-1">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-wide text-cyan-200/70">
        <span className="flex items-center gap-1">
          {desc.label}
          {modulated && (
            <span title="audio-modulated" className="text-magenta-neon">
              ◉
            </span>
          )}
        </span>
        {(desc.kind === 'float' || desc.kind === 'int') && (
          <span className="text-cyan-100/90 tabular-nums">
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
          min={desc.min}
          max={desc.max}
          step={desc.step ?? (desc.kind === 'int' ? 1 : 0.01)}
          value={typeof value === 'number' ? value : 0}
          onChange={(e) => set(parseFloat(e.target.value))}
        />
      );
    case 'bool':
      return (
        <button
          onClick={() => set(!value)}
          className={`self-start rounded px-2 py-0.5 text-xs ${
            value ? 'bg-cyan-neon/30 text-cyan-100 shadow-neon' : 'bg-white/5 text-white/50'
          }`}
        >
          {value ? 'On' : 'Off'}
        </button>
      );
    case 'enum':
      return (
        <select
          value={String(value)}
          onChange={(e) => set(e.target.value)}
          className="rounded bg-black/40 px-2 py-1 text-xs text-cyan-100 outline-none ring-1 ring-cyan-neon/20"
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
              step={0.01}
              value={v[i]}
              onChange={(e) => {
                const nv: [number, number] = [v[0], v[1]];
                nv[i] = parseFloat(e.target.value) || 0;
                set(nv);
              }}
              className="w-full rounded bg-black/40 px-2 py-1 text-xs text-cyan-100 outline-none ring-1 ring-cyan-neon/20"
            />
          ))}
        </div>
      );
    }
    default:
      return null;
  }
}
