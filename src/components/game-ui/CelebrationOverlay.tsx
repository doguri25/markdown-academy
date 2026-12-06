'use client';

import { useEffect, useState, type CSSProperties } from 'react';

const SHARDS = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  x: (i - 11) * 27 * 1.25,
  y: -115 - (i % 5) * 40,
  rotate: (i % 2 === 0 ? 1 : -1) * (130 + i * 22),
  delay: (i % 4) * 18,
  color: ['#E8C56B', '#38BDF8', '#A5B4FC', '#34D399', '#F8FAFC'][i % 5]!,
}));

/**
 * Lightweight pure-CSS shard burst (no animation library).
 * Each shard reads its trajectory from CSS custom properties.
 */
export function CelebrationOverlay({ active }: { active: boolean }) {
  const [burstId, setBurstId] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    setBurstId((n) => n + 1);
    setVisible(true);
    const t = window.setTimeout(() => setVisible(false), 1900);
    return () => window.clearTimeout(t);
  }, [active]);

  if (!visible) return null;

  return (
    <div
      key={burstId}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center overflow-hidden"
    >
      {SHARDS.map((c) => (
        <div
          key={c.id}
          style={
            {
              backgroundColor: c.color,
              animationDelay: `${c.delay}ms`,
              '--sx': `${c.x}px`,
              '--sy': `${c.y}px`,
              '--sr': `${c.rotate}deg`,
            } as CSSProperties
          }
          className="celebration-shard cyber-clip-sm absolute h-3.5 w-3.5 shadow-[0_0_10px_rgba(232,197,107,0.65)]"
        />
      ))}
    </div>
  );
}
