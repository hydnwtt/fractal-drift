import { useStore } from '../store';
import { SCENES } from '../scenes/registry';

export function SceneTabs() {
  const sceneId = useStore((s) => s.sceneId);
  const setScene = useStore((s) => s.setScene);
  return (
    <div className="flex flex-wrap gap-1">
      {SCENES.map((s, i) => (
        <button
          key={s.id}
          onClick={() => setScene(s.id)}
          className={`section-label rounded-sm border px-2.5 py-1 text-[11px] uppercase tracking-wide transition ${
            sceneId === s.id
              ? 'border-cyan-neon/70 bg-gradient-to-r from-cyan-neon/30 to-magenta-neon/30 text-white shadow-neon'
              : 'border-white/10 bg-white/5 text-white/55 hover:border-magenta-neon/50 hover:text-cyan-100'
          }`}
          title={`${s.label} (${i + 1})`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
