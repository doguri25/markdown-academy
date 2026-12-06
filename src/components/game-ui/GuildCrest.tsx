import type { AvatarId } from '@/lib/types/learner';

export const CREST_META: Record<AvatarId, { label: string; subtitle: string; color: string }> = {
  fox: { label: '나침반 문장', subtitle: '탐험과 설계', color: '#D4AF37' },
  owl: { label: '깃펜 문장', subtitle: '기록과 지혜', color: '#4F46E5' },
  cat: { label: '천구의 문장', subtitle: '구조와 통찰', color: '#0D9488' },
  dragon: { label: '천칭 문장', subtitle: '균형과 규율', color: '#E11D48' },
};

export function GuildCrest({
  id,
  size = 28,
  className = '',
}: {
  id: AvatarId;
  size?: number;
  className?: string;
}) {
  const accent = CREST_META[id]?.color ?? '#D4AF37';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20 3L34 8.5V19.5C34 27.6 28 33.8 20 37C12 33.8 6 27.6 6 19.5V8.5L20 3Z"
        fill="#1E293B"
        stroke={accent}
        strokeWidth="2.4"
      />
      {id === 'fox' && (
        <>
          <circle cx="20" cy="20" r="7.5" stroke={accent} strokeWidth="1.6" />
          <path d="M20 10L22.5 17.5L30 20L22.5 22.5L20 30L17.5 22.5L10 20L17.5 17.5L20 10Z" fill="#FDE68A" />
        </>
      )}
      {id === 'owl' && (
        <path
          d="M27 11C21.5 12 16.5 16.5 14 23L11.5 29L17.5 26.5C23.5 24 27 18.5 27 11ZM14 23L22 15.5"
          stroke="#FDE68A"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {id === 'cat' && (
        <>
          <circle cx="20" cy="20" r="8" stroke="#99F6E4" strokeWidth="1.8" />
          <ellipse cx="20" cy="20" rx="8" ry="3.2" transform="rotate(-28 20 20)" stroke={accent} strokeWidth="1.6" />
          <circle cx="20" cy="20" r="2.2" fill="#FDE68A" />
        </>
      )}
      {id === 'dragon' && (
        <path
          d="M20 10V29M13 15H27M11 22L13.5 15L16 22H11ZM24 22L26.5 15L29 22H24ZM15.5 29H24.5"
          stroke="#FDE68A"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
