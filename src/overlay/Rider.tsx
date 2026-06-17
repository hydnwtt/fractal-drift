// Third-person "rider" overlay — a rear-view character planted lower-center
// that steers toward and leans into the vanishing-point sway. Original design
// (not anyone's IP). 2D composited; no true occlusion (documented limitation).
// Chase math ported from Appendix A.

import { useEffect, useRef } from 'react';
import { useStore } from '../store';
import { useRenderer } from '../ui/EngineContext';

const SKINS = ['racer', 'surfer', 'glider'];

export function Rider() {
  const renderer = useRenderer();
  const enabled = useStore((s) => s.rider.enabled);
  const skin = useStore((s) => s.rider.skin);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    let t0 = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const el = wrapRef.current;
      if (!el) return;
      const info = renderer.getOverlayInfo();
      const active = info.sceneId === 'tunnel' || info.sceneId === 'raymarch';
      el.style.opacity = active ? '1' : '0';
      if (!active) return;

      const W = window.innerWidth;
      const H = window.innerHeight;
      const t = (now - t0) / 1000;

      // vanishing point in pixels (vpX aspect-corrected by short axis)
      const vpPxX = W / 2 + info.vpX * (H / 2);
      const cx = W / 2;
      // x = lerp(center, vanishingPoint, 0.42)
      const x = cx + (vpPxX - cx) * 0.42;
      const speedBob = 4 * (0.6 + info.flySpeed * 0.5) + info.beat * 6;
      const y = H * 0.8 + Math.sin(t * 5) * speedBob;
      // lean
      let lean = clamp(((vpPxX - cx) / W) * 72, -17, 17) + Math.sin(t * 3) * 1.5;

      el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${lean}deg) scale(${
        1 + info.beat * 0.06
      })`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, renderer]);

  if (!enabled) return null;

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none fixed left-0 top-0 z-20 transition-opacity duration-300"
      style={{ width: 140, height: 140, opacity: 0 }}
    >
      <Skin name={skin} />
    </div>
  );
}

function Skin({ name }: { name: string }) {
  if (name === 'surfer') return <Surfer />;
  if (name === 'glider') return <Glider />;
  return <Racer />;
}

function Racer() {
  return (
    <svg viewBox="0 0 140 140" className="drop-shadow-[0_0_12px_rgba(34,225,255,0.5)]">
      <ellipse cx="70" cy="120" rx="46" ry="10" fill="#000" opacity="0.35" />
      {/* kart body */}
      <path d="M30 96 L110 96 L98 70 L42 70 Z" fill="#16203a" stroke="#22e1ff" strokeWidth="2" />
      {/* wheels */}
      <rect x="22" y="92" width="18" height="26" rx="6" fill="#0b1020" stroke="#ff3df0" strokeWidth="2" />
      <rect x="100" y="92" width="18" height="26" rx="6" fill="#0b1020" stroke="#ff3df0" strokeWidth="2" />
      {/* seat back + rider torso */}
      <rect x="56" y="40" width="28" height="38" rx="10" fill="#1d2c52" stroke="#22e1ff" strokeWidth="2" />
      <circle cx="70" cy="34" r="16" fill="#26345e" stroke="#22e1ff" strokeWidth="2" />
      {/* helmet shine */}
      <circle cx="64" cy="29" r="4" fill="#9af6ff" opacity="0.8" />
    </svg>
  );
}

function Surfer() {
  return (
    <svg viewBox="0 0 140 140" className="drop-shadow-[0_0_12px_rgba(255,61,240,0.5)]">
      <ellipse cx="70" cy="122" rx="48" ry="8" fill="#000" opacity="0.3" />
      <path d="M26 110 Q70 96 114 110 L108 118 Q70 108 32 118 Z" fill="#1d2c52" stroke="#ff3df0" strokeWidth="2" />
      <rect x="60" y="44" width="20" height="56" rx="9" fill="#16203a" stroke="#22e1ff" strokeWidth="2" />
      <circle cx="70" cy="36" r="15" fill="#26345e" stroke="#22e1ff" strokeWidth="2" />
      <path d="M58 60 L40 50 M82 60 L100 50" stroke="#22e1ff" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Glider() {
  return (
    <svg viewBox="0 0 140 140" className="drop-shadow-[0_0_12px_rgba(34,225,255,0.5)]">
      <path d="M20 70 Q70 40 120 70 L70 64 Z" fill="#1d2c52" stroke="#22e1ff" strokeWidth="2" />
      <rect x="60" y="64" width="20" height="44" rx="9" fill="#16203a" stroke="#22e1ff" strokeWidth="2" />
      <circle cx="70" cy="58" r="14" fill="#26345e" stroke="#ff3df0" strokeWidth="2" />
      <path d="M50 96 L42 120 M90 96 L98 120" stroke="#ff3df0" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

export { SKINS };
