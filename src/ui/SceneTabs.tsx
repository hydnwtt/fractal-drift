import { useStore } from '../store';
import { SCENES } from '../scenes/registry';

export function SceneTabs() {
  const sceneId = useStore((s) => s.sceneId);
  const setScene = useStore((s) => s.setScene);
  return (
    <div className="win-tabstrip">
      {SCENES.map((s, i) => (
        <button
          key={s.id}
          onClick={() => setScene(s.id)}
          className={`win-tab ${sceneId === s.id ? 'is-active' : ''}`}
          title={`${s.label} (${i + 1})`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
