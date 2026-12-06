'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useShallow } from 'zustand/react/shallow';
import {
  BookOpen,
  Compass,
  KeyRound,
  Moon,
  Music,
  Printer,
  SlidersHorizontal,
  Sun,
  TerminalSquare,
  Volume1,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react';
import { BGM_TRACK_TITLES, soundManager, type BgmTrack } from '@/engine/vn/soundManager';
import { RANK_INFO } from '@/lib/types/learner';
import { useAuthStore } from '@/stores/useAuthStore';
import { GuildCrest } from '@/components/game-ui/GuildCrest';

const DEFAULT_PREFS = { bgmEnabled: true, sfxEnabled: true, volume: 0.45 };

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  iconClass: string;
  labelClass: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/map',
    label: '연대기 맵',
    icon: Compass,
    iconClass: 'text-sky-600 dark:text-sky-300',
    labelClass: 'hidden sm:inline',
  },
  {
    href: '/codex',
    label: '문법 도감',
    icon: BookOpen,
    iconClass: 'text-amber-600 dark:text-amber-300',
    labelClass: 'hidden sm:inline',
  },
  {
    href: '/sandbox',
    label: '연습장',
    icon: TerminalSquare,
    iconClass: 'text-teal-600 dark:text-teal-300',
    labelClass: 'hidden md:inline',
  },
];

const playClick = () => soundManager.playSfx('click');

/** Audio controls popover: BGM / SFX toggles + master volume slider. */
const AudioControl = memo(function AudioControl() {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [track, setTrack] = useState<BgmTrack | null>(null);
  const [open, setOpen] = useState(false);
  const [alignLeft, setAlignLeft] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Hydration-safe: read persisted audio prefs only after mount.
  useEffect(() => {
    const sync = () => {
      setPrefs(soundManager.getPrefs());
      setTrack(soundManager.getCurrentTrack());
    };
    sync();
    return soundManager.subscribe(sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const volumePct = Math.round(prefs.volume * 100);
  const anyOn = prefs.bgmEnabled || prefs.sfxEnabled;
  const VolIcon = !anyOn || volumePct === 0 ? VolumeX : volumePct < 45 ? Volume1 : Volume2;
  const trackTitle = track ? BGM_TRACK_TITLES[track] : '';

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => {
          playClick();
          if (!open && wrapRef.current) {
            const rect = wrapRef.current.getBoundingClientRect();
            setAlignLeft(rect.right < 304);
          }
          setOpen((v) => !v);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="사운드 설정"
        title={prefs.bgmEnabled && trackTitle ? `현재 트랙: ${trackTitle}` : '사운드 설정'}
        className={`cyber-clip-sm inline-flex h-10 items-center gap-1.5 border px-2.5 text-xs font-bold transition ${
          anyOn
            ? 'border-sky-500/50 bg-sky-100 text-sky-900 dark:bg-sky-500/15 dark:text-sky-200'
            : 'border-slate-300 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
        }`}
      >
        <VolIcon className="h-4 w-4 shrink-0" />
        <span className="hidden max-w-[165px] truncate text-[11px] 2xl:inline">
          {prefs.bgmEnabled ? trackTitle || 'BGM' : '배경음 꺼짐'}
        </span>
        <span className="hidden sm:inline 2xl:hidden">사운드</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="사운드 설정"
          style={{ transformOrigin: alignLeft ? 'top left' : 'top right' }}
          className={`popover-in cyber-clip-sm absolute ${
            alignLeft ? 'left-0' : 'right-0'
          } top-[calc(100%+8px)] z-50 w-[min(18rem,calc(100vw-1.5rem))] border border-amber-400/40 bg-[#0B1020] p-4 text-slate-100 shadow-[0_18px_40px_rgba(2,6,23,0.6)]`}
        >
          <div className="mb-3 flex items-center gap-2 border-b border-amber-300/20 pb-2.5">
            <Music className="h-4 w-4 shrink-0 text-amber-300" />
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-300/80">
                Now Playing
              </div>
              <div className="truncate text-sm font-bold text-white">
                {prefs.bgmEnabled ? trackTitle || '대기 중' : '배경음 꺼짐'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={prefs.bgmEnabled}
              onClick={() => soundManager.setBgmEnabled(!prefs.bgmEnabled)}
              className={`cyber-clip-sm inline-flex h-10 items-center justify-center gap-1.5 border text-xs font-black transition ${
                prefs.bgmEnabled
                  ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                  : 'border-slate-600 bg-slate-800 text-slate-400'
              }`}
            >
              <Music className="h-3.5 w-3.5" />
              BGM {prefs.bgmEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={prefs.sfxEnabled}
              onClick={() => {
                soundManager.setSfxEnabled(!prefs.sfxEnabled);
                if (!prefs.sfxEnabled) window.setTimeout(playClick, 0);
              }}
              className={`cyber-clip-sm inline-flex h-10 items-center justify-center gap-1.5 border text-xs font-black transition ${
                prefs.sfxEnabled
                  ? 'border-teal-400/70 bg-teal-500/20 text-teal-100'
                  : 'border-slate-600 bg-slate-800 text-slate-400'
              }`}
            >
              {prefs.sfxEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              SFX {prefs.sfxEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <label className="mt-3.5 block">
            <span className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-300">
              <span>마스터 볼륨</span>
              <span className="font-mono text-amber-200">{volumePct}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={volumePct}
              aria-label="마스터 볼륨"
              onChange={(e) => soundManager.setVolume(Number(e.target.value) / 100)}
              onPointerUp={() => playClick()}
              className="h-2 w-full cursor-pointer accent-amber-300"
            />
          </label>
        </div>
      )}
    </div>
  );
});

export const TopHud = memo(function TopHud() {
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const profile = useAuthStore((s) => s.profile);
  const { updateGuideMode, updateTheme, logout } = useAuthStore(
    useShallow((s) => ({
      updateGuideMode: s.updateGuideMode,
      updateTheme: s.updateTheme,
      logout: s.logout,
    }))
  );

  const handleLogout = useCallback(() => {
    playClick();
    logout();
    router.push('/');
  }, [logout, router]);

  if (!profile) return null;

  const rank = RANK_INFO[profile.rankLevel];
  const nextRank =
    profile.rankLevel < 6 ? RANK_INFO[(profile.rankLevel + 1) as keyof typeof RANK_INFO] : null;
  const pct = nextRank
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(((profile.xp - rank.minXp) / Math.max(1, nextRank.minXp - rank.minXp)) * 100)
        )
      )
    : 100;

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const printActive = isActive('/print');

  return (
    <header className="no-print z-40 border-b border-amber-500/25 bg-[var(--bg-card)]/96 shadow-sm md:sticky md:top-0">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-1.5 px-3 py-1.5 sm:gap-2 sm:py-2 md:px-6">
        {/* Left: Crest + Rank + XP */}
        <div className="flex items-center gap-3">
          <Link
            href="/map"
            onClick={playClick}
            aria-label="아카데미 연대기 맵으로 이동"
            className="cyber-clip-sm flex h-11 w-11 items-center justify-center border border-amber-400/50 bg-[#0B1020] shadow-sm transition hover:scale-105"
            title="아카데미 연대기 맵"
          >
            <GuildCrest id={profile.avatarId} size={30} />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black tracking-tight text-[var(--text-main)] md:text-base">
                {profile.nickname}
              </span>
              <span className="cyber-clip-sm bg-amber-300 px-2 py-0.5 text-[11px] font-black text-slate-950">
                {rank.badge} · Lv.{profile.rankLevel} {rank.title}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <div
                role="progressbar"
                aria-label="다음 등급까지 경험치"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                className="h-2 w-28 overflow-hidden rounded-full border border-amber-500/35 bg-[var(--bg-muted)] sm:w-36"
              >
                <div
                  className="h-full bg-gradient-to-r from-sky-500 via-indigo-400 to-amber-300 transition-[width] duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="font-mono text-xs font-bold text-[var(--text-sub)]">
                {profile.xp} XP
              </span>
            </div>
          </div>
        </div>

        {/* Center Nav */}
        <nav aria-label="주요 메뉴" className="flex flex-wrap items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={playClick}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`cyber-clip-sm inline-flex min-h-[40px] items-center gap-1.5 border px-3 py-1.5 text-sm font-bold transition-colors ${
                  active
                    ? 'border-amber-400 bg-amber-50 text-slate-950 shadow-[inset_0_-2px_0_rgba(232,197,107,0.9)] dark:bg-amber-400/10 dark:text-white'
                    : 'border-slate-300 bg-slate-100 text-slate-900 hover:border-amber-400/70 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100'
                }`}
              >
                <Icon className={`h-4 w-4 ${item.iconClass}`} />
                <span className={item.labelClass}>{item.label}</span>
              </Link>
            );
          })}
          <Link
            href="/print"
            onClick={playClick}
            aria-current={printActive ? 'page' : undefined}
            className={`cyber-clip-sm inline-flex min-h-[40px] items-center gap-1.5 border px-3 py-1.5 text-sm font-extrabold transition-colors ${
              printActive
                ? 'border-amber-500 bg-amber-300 text-slate-950'
                : 'border-amber-500/50 bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-400/15 dark:text-amber-200 dark:hover:bg-amber-400/25'
            }`}
          >
            <Printer className="h-4 w-4" />
            <span>출력실</span>
          </Link>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          <AudioControl />

          <button
            type="button"
            onClick={() => {
              playClick();
              void updateGuideMode(profile.guideMode === 'friendly' ? 'fast' : 'friendly');
            }}
            aria-label={`해설 밀도: ${profile.guideMode === 'friendly' ? '상세 해설' : '핵심 요약'} (클릭하여 전환)`}
            title="해설 밀도 전환 (상세 해설 vs 핵심 요약)"
            className="cyber-clip-sm inline-flex h-10 items-center gap-1.5 border border-slate-300 bg-slate-100 px-2.5 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
            <span className="hidden sm:inline">
              {profile.guideMode === 'friendly' ? '상세 해설' : '핵심 요약'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playClick();
              void updateTheme(profile.theme === 'light' ? 'dark' : 'light');
            }}
            aria-label={profile.theme === 'light' ? '다크 테마로 전환' : '라이트 테마로 전환'}
            title="라이트/다크 테마 전환"
            className="cyber-clip-sm inline-flex h-10 w-10 items-center justify-center border border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-700 dark:bg-slate-800/90 dark:text-amber-300"
          >
            {profile.theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="다른 4자리 PIN으로 전환"
            title="다른 4자리 PIN으로 전환"
            className="cyber-clip-sm inline-flex h-10 items-center gap-1 border border-rose-400/50 bg-rose-100 px-2.5 text-xs font-bold text-rose-800 hover:bg-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
          >
            <KeyRound className="h-4 w-4" />
            <span className="hidden sm:inline">PIN 전환</span>
          </button>
        </div>
      </div>
    </header>
  );
});
