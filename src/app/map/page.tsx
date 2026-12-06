'use client';

import { useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Flame,
  Lock,
  Play,
  Printer,
  Star,
  Unlock,
} from 'lucide-react';
import { CHAPTERS, getStageSummary } from '@/engine/curriculum/metadata';
import { BACKGROUNDS } from '@/engine/vn/types';
import { soundManager } from '@/engine/vn/soundManager';
import { useAuthStore } from '@/stores/useAuthStore';
import { TopHud } from '@/components/game-ui/TopHud';
import { RuneParticles } from '@/components/game-ui/RuneParticles';
import { GameButton } from '@/components/game-ui/GameButton';

export default function WorldMapPage() {
  const router = useRouter();
  const initialized = useAuthStore((s) => s.initialized);
  const profile = useAuthStore((s) => s.profile);
  const progress = useAuthStore((s) => s.progress);
  const mistakes = useAuthStore((s) => s.mistakes);
  const unlockAllChapters = useAuthStore((s) => s.unlockAllChapters);

  useEffect(() => {
    if (initialized && !profile) {
      router.replace('/');
    }
  }, [initialized, profile, router]);

  useEffect(() => {
    soundManager.setTrack('title');
  }, []);

  const { totalStages, completedCount, totalStars, activeMistakeCount } = useMemo(() => {
    const total = CHAPTERS.reduce((acc, c) => acc + c.stageIds.length, 0);
    const done = Object.values(progress).filter((p) => p.status === 'completed').length;
    const stars = Object.values(progress).reduce((acc, p) => acc + (p.stars ?? 0), 0);
    const activeMistakes = Object.values(mistakes).filter((m) => !m.resolved).length;
    return {
      totalStages: total,
      completedCount: done,
      totalStars: stars,
      activeMistakeCount: activeMistakes,
    };
  }, [progress, mistakes]);

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center text-lg font-bold">
        아카데미 연대기 불러오는 중...
      </div>
    );
  }

  const allUnlocked = CHAPTERS.every(
    (c) => c.chapterId === 0 || profile.unlockedChapters.includes(c.chapterId)
  );
  const continueStageId = profile.lastStageId || '0-1';

  return (
    <div className="cyber-grid-bg relative min-h-screen pb-16">
      <RuneParticles subtle />
      <TopHud />

      <main className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 pt-6 md:px-6">
        {/* Campaign Banner */}
        <section className="card-game cyber-clip relative overflow-hidden p-5 md:p-7">
          <div className="pointer-events-none absolute left-0 top-0 h-1 w-32 bg-amber-300" />
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="cyber-clip-sm inline-flex items-center gap-1 bg-amber-300 px-3 py-1 text-xs font-black text-slate-950">
                  <Flame className="h-3.5 w-3.5 text-rose-600" />
                  <span>{profile.streakDays}일차 수련</span>
                </span>
                <span className="cyber-clip-sm border border-sky-400/40 bg-sky-100 dark:bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-900 dark:text-sky-200">
                  완료 {completedCount} / {totalStages} 스테이지
                </span>
                <span className="cyber-clip-sm inline-flex items-center gap-1 border border-amber-400/40 bg-amber-100 dark:bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-900 dark:text-amber-200">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  <span>
                    {totalStars} / {totalStages * 3}
                  </span>
                </span>
              </div>
              <h1 className="mt-2.5 text-2xl md:text-3xl font-black tracking-tight">
                스크립트 길드 연대기 맵
              </h1>
              <p className="mt-1 text-sm md:text-base font-medium text-[var(--text-sub)]">
                가벼운 오리엔테이션 튜토리얼부터 GFM 표·실무 문서 아키텍처까지 6개 실전 챕터를 탐험하세요. 경험자는 전체 챕터를 즉시 열어 원하는 과정부터 학습할 수 있습니다.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {!allUnlocked && (
                <GameButton
                  variant="neutral"
                  size="md"
                  className="whitespace-nowrap"
                  onClick={() => void unlockAllChapters()}
                >
                  <Unlock className="h-4 w-4 text-sky-600 dark:text-sky-300" />
                  <span>전체 챕터 자유 열람</span>
                </GameButton>
              )}

              <GameButton
                href={`/play/${continueStageId}`}
                variant="gold"
                size="md"
                className="whitespace-nowrap"
              >
                <Play className="h-4 w-4 shrink-0" />
                <span>이어하기 ({continueStageId})</span>
              </GameButton>
            </div>
          </div>

          {activeMistakeCount > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-400/45 bg-rose-500/10 px-4 py-2.5">
              <span className="flex items-center gap-2 text-sm font-bold">
                <AlertCircle className="h-4 w-4 text-rose-500" />
                <span>
                  복습이 필요한 오답 문법 <strong>{activeMistakeCount}건</strong>이 기록되어 있습니다.
                </span>
              </span>
              <Link
                href="/print/mistakes"
                className="cyber-clip-sm inline-flex items-center gap-1.5 bg-rose-600 px-3 py-1 text-xs font-black text-white hover:bg-rose-500"
              >
                <Printer className="h-3.5 w-3.5" />
                오답 복습 퀴즈지 출력
              </Link>
            </div>
          )}
        </section>

        {/* Prologue + 6 Chapters Chronicle Grid */}
        <section className="space-y-5">
          {CHAPTERS.map((chapter) => {
            const isUnlocked =
              chapter.chapterId === 0 || profile.unlockedChapters.includes(chapter.chapterId);
            const bg = BACKGROUNDS[chapter.background];
            const chapterDone = chapter.stageIds.filter(
              (id) => progress[id]?.status === 'completed'
            ).length;
            const chapterPct = Math.round(
              (chapterDone / Math.max(1, chapter.stageIds.length)) * 100
            );

            return (
              <div
                key={chapter.chapterId}
                className={`card-game overflow-hidden transition ${
                  !isUnlocked ? 'opacity-85' : ''
                }`}
              >
                {/* Chapter Banner */}
                <div className="relative flex flex-col justify-between gap-3 border-b border-amber-500/20 p-5 md:flex-row md:items-center">
                  <Image
                    src={bg.image}
                    alt={chapter.title}
                    fill
                    loading="lazy"
                    sizes="(max-width: 768px) 100vw, 1152px"
                    className="object-cover opacity-20"
                  />
                  <div className="relative z-10">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="cyber-clip-sm px-2.5 py-0.5 text-xs font-black text-white shadow-sm"
                        style={{ backgroundColor: chapter.themeColor }}
                      >
                        {chapter.chapterId === 0
                          ? `Prologue · ${chapter.levelLabel}`
                          : `Chapter ${chapter.chapterId} · ${chapter.levelLabel}`}
                      </span>
                      <span className="font-mono text-xs font-bold text-[var(--text-sub)]">
                        {chapterDone} / {chapter.stageIds.length} 완료 ({chapterPct}%)
                      </span>
                      <div
                        role="progressbar"
                        aria-label={`${chapter.title} 진행률`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={chapterPct}
                        className="h-2 w-24 overflow-hidden rounded-full border border-amber-500/35 bg-[var(--bg-muted)]"
                      >
                        <div
                          className="h-full bg-gradient-to-r from-sky-500 via-indigo-400 to-amber-300 transition-[width] duration-300"
                          style={{ width: `${chapterPct}%` }}
                        />
                      </div>
                      {!isUnlocked && (
                        <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-slate-200">
                          <Lock className="h-3 w-3 text-amber-300" /> 이전 길드 심사 통과 시 해금
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 text-xl md:text-2xl font-black tracking-tight">
                      {chapter.title}
                    </h2>
                    <p className="mt-0.5 text-sm font-medium text-[var(--text-sub)]">
                      {chapter.description}
                    </p>
                  </div>

                  <div className="relative z-10 flex gap-2">
                    <GameButton
                      href={`/print/cheatsheet?chapter=${chapter.chapterId}`}
                      variant="neutral"
                      size="md"
                      className="whitespace-nowrap"
                    >
                      <Printer className="h-4 w-4" />
                      <span>요약표 출력</span>
                    </GameButton>
                  </div>
                </div>

                {/* Stages Grid */}
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
                  {chapter.stageIds.map((stageId) => {
                    const st = getStageSummary(stageId);
                    if (!st) return null;
                    const p = progress[stageId];
                    const isDone = p?.status === 'completed';
                    const isRecommended = stageId === continueStageId && isUnlocked;

                    const cardContent = (
                      <>
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-xs font-black text-sky-700 dark:text-sky-300">
                              {stageId}
                            </span>
                            {!isUnlocked ? (
                              <Lock className="h-4 w-4 text-slate-400" />
                            ) : isRecommended ? (
                              <span className="rounded bg-amber-300 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                                다음 추천
                              </span>
                            ) : isDone ? (
                              <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                            ) : st.isBoss ? (
                              <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                                심사
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-1 text-sm font-black leading-snug">{st.title}</div>
                          <div className="mt-1 text-xs font-medium text-[var(--text-sub)]">
                            {st.subtitle}
                          </div>
                        </div>

                        <div className="mt-3 flex items-center gap-0.5">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-4 w-4 ${
                                (p?.stars ?? 0) >= s
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    );

                    if (!isUnlocked) {
                      return (
                        <button
                          key={stageId}
                          type="button"
                          aria-disabled="true"
                          onClick={() => soundManager.playSfx('error')}
                          className="cyber-clip-sm flex cursor-not-allowed flex-col justify-between border border-slate-300/70 bg-slate-100/80 p-3.5 text-left dark:border-slate-800 dark:bg-slate-900/60"
                        >
                          {cardContent}
                        </button>
                      );
                    }

                    return (
                      <Link
                        key={stageId}
                        href={`/play/${stageId}`}
                        prefetch={false}
                        onMouseEnter={() => router.prefetch(`/play/${stageId}`)}
                        onFocus={() => router.prefetch(`/play/${stageId}`)}
                        onClick={() => soundManager.playSfx('click')}
                        className={`cyber-clip-sm flex flex-col justify-between border p-3.5 transition ${
                          isRecommended
                            ? 'ring-2 ring-amber-400/70 border-amber-400 bg-amber-50/70 dark:bg-amber-400/10 hover:-translate-y-0.5'
                            : isDone
                              ? 'border-teal-500/60 bg-teal-500/10 hover:-translate-y-0.5'
                              : st.isBoss
                                ? 'border-rose-500/60 bg-rose-500/10 hover:-translate-y-0.5'
                                : 'border-slate-300 dark:border-slate-700 bg-[var(--bg-canvas)] hover:-translate-y-0.5 hover:border-amber-400/75'
                        }`}
                      >
                        {cardContent}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
