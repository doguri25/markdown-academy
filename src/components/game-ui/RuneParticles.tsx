'use client';

const MOTES = Array.from({ length: 10 }, (_, idx) => ({
  id: idx,
  size: idx % 3 === 0 ? 5 : 3.5,
  left: `${(idx * 9.7 + 4) % 94}%`,
  top: `${(idx * 13.3 + 7) % 88}%`,
  duration: `${6 + (idx % 4) * 1.4}s`,
  delay: `${(idx % 4) * 0.7}s`,
  isSky: idx % 2 === 0,
}));

export function RuneParticles({ subtle = false }: { subtle?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${
        subtle ? 'opacity-25' : 'opacity-45'
      }`}
    >
      {MOTES.map((m) => (
        <span
          key={m.id}
          style={{
            left: m.left,
            top: m.top,
            width: m.size,
            height: m.size,
            animationDuration: m.duration,
            animationDelay: m.delay,
          }}
          className={`rune-mote-float absolute rounded-full ${
            m.isSky ? 'bg-sky-300' : 'bg-amber-300'
          }`}
        />
      ))}
    </div>
  );
}
