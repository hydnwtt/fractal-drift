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
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            sceneId === s.id
              ? 'bg-gradient-to-r from-cyan-neon/40 to-magenta-neon/40 text-white shadow-neon'
              : 'bg-white/5 text-white/60 hover:bg-white/10'
          }`}
          title={`${s.label} (${i + 1})`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
