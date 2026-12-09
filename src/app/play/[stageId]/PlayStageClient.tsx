'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, BookOpen, Lock } from 'lucide-react';
import type { StageScript, StageStep } from '@/engine/vn/types';
import { getTrackForStage, soundManager } from '@/engine/vn/soundManager';
import { useAuthStore } from '@/stores/useAuthStore';
import { TopHud } from '@/components/game-ui/TopHud';
import { VnStage } from '@/components/vn/VnStage';
import { GameButton } from '@/components/game-ui/GameButton';

const loadMissionWorkspace = () =>
  import('@/components/editor/MissionWorkspace').then((m) => m.MissionWorkspace);

const MissionWorkspace = dynamic(loadMissionWorkspace, {
  ssr: false,
  loading: () => (
    <div className="card-game flex min-h-[420px] items-center justify-center text-sm font-bold">
      미션 작업대 준비 중...
    </div>
  ),
});

const isPlayable = (s: StageStep | undefined) =>
  s?.type === 'dialogue' || s?.type === 'choice' || s?.type === 'mission';

interface PlayStageClientProps {
  stage: StageScript;
  nextStageId?: string;
  nextStageChapterId?: number;
  initialTargetHtml?: string;
}

export function PlayStageClient({
  stage,
  nextStageId,
  nextStageChapterId,
  initialTargetHtml,
}: PlayStageClientProps) {
  const router = useRouter();
  const initialized = useAuthStore((s) => s.initialized);
  const profile = useAuthStore((s) => s.profile);
  const hasProfile = Boolean(profile);

  const [stepIdx, setStepIdx] = useState(0);
  const [hintsOpened, setHintsOpened] = useState(0);

  useEffect(() => {
    if (initialized && !profile) {
      router.replace('/');
    }
  }, [initialized, profile, router]);

  useEffect(() => {
    if (!hasProfile) return;
    soundManager.setTrack(getTrackForStage(stage.chapterId, stage.isBoss));
  }, [stage.chapterId, stage.isBoss, hasProfile]);

  // Preload the heavy mission chunks (workspace + CodeMirror) while the story plays
  useEffect(() => {
    if (!hasProfile) return;
    const idle =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback
        : (cb: () => void) => window.setTimeout(cb, 600);
    idle(() => {
      void loadMissionWorkspace();
      void import('@/components/editor/MarkdownEditor');
    });
    if (nextStageId) router.prefetch(`/play/${nextStageId}`);
  }, [hasProfile, nextStageId, router]);

  const steps = stage.steps;
  const currentStep = steps[stepIdx];
  const missionStepIdx = steps.findIndex((s) => s.type === 'mission');
  const missionStep = missionStepIdx >= 0 ? steps[missionStepIdx] : undefined;

  // Bring the workspace into view when switching between story and mission (mobile)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [currentStep?.type]);

  const handleAdvance = useCallback(() => {
    let next = stepIdx + 1;
    while (next < steps.length && !isPlayable(steps[next])) next++;
    // Never skip past the mission from the story (prevents blank reward-step soft-lock)
    if (missionStepIdx >= 0 && stepIdx < missionStepIdx) next = Math.min(next, missionStepIdx);
    if (next < steps.length) {
      setStepIdx(next);
    } else {
      router.push(nextStageId ? `/play/${nextStageId}` : '/map');
    }
  }, [stepIdx, steps, missionStepIdx, nextStageId, router]);

  const handleBack = useCallback(() => {
    let prev = stepIdx - 1;
    while (prev > 0 && !isPlayable(steps[prev])) prev--;
    setStepIdx(Math.max(0, prev));
  }, [stepIdx, steps]);

  const handleJumpToMission = useCallback(() => {
    if (missionStepIdx >= 0) setStepIdx(missionStepIdx);
  }, [missionStepIdx]);

  const handleOpenHint = useCallback(() => {
    const max = missionStep?.type === 'mission' ? missionStep.hints.length : 0;
    setHintsOpened((h) => Math.min(max, h + 1));
  }, [missionStep]);

  const handleClearedNavigate = useCallback(
    (target?: string) => {
      router.push(target ? `/play/${target}` : '/print/certificate');
    },
    [router]
  );

  if (!initialized || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center text-lg font-bold">
        아카데미 스테이지 불러오는 중...
      </div>
    );
  }

  const isStageUnlocked =
    stage.chapterId === 0 || profile.unlockedChapters.includes(stage.chapterId);

  if (!isStageUnlocked) {
    return (
      <div className="min-h-screen">
        <TopHud />
        <main className="mx-auto max-w-xl px-4 py-16 text-center">
          <div className="card-game cyber-clip mx-auto space-y-4 p-8">
            <Lock className="mx-auto h-10 w-10 text-amber-300" />
            <h1 className="text-2xl font-black">잠겨 있는 챕터입니다</h1>
            <p className="text-sm font-medium text-[var(--text-sub)]">
              이전 챕터의 길드 심사를 통과하거나 연대기 맵에서 &lsquo;전체 챕터 자유 열람&rsquo;을 선택해 입장할 수 있습니다.
            </p>
            <GameButton href="/map" variant="gold">
              연대기 맵으로 돌아가기
            </GameButton>
          </div>
        </main>
      </div>
    );
  }

  const guideMode = profile.guideMode ?? 'friendly';

  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip pb-10 lg:h-[100dvh] lg:overflow-hidden lg:pb-0">
      <TopHud />

      <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col gap-3 px-3 pt-3 md:px-6 lg:min-h-0 lg:gap-2 lg:overflow-hidden lg:py-2">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <Link
            href="/map"
            onClick={() => soundManager.playSfx('click')}
            className="cyber-clip-sm inline-flex items-center gap-1.5 border border-slate-300 bg-[var(--bg-card)] px-3 py-1.5 text-xs font-bold text-[var(--text-main)] hover:border-amber-400 dark:border-amber-300/35 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>연대기 맵</span>
          </Link>

          <div className="flex flex-col items-center text-center lg:flex-row lg:gap-2.5">
            <span className="font-mono text-xs font-black text-indigo-600 dark:text-amber-300">
              {stage.chapterId === 0 ? `PROLOGUE ${stage.stageId}` : `STAGE ${stage.stageId}`}
            </span>
            <h1 className="text-sm font-black sm:text-base md:text-lg">{stage.title}</h1>
          </div>

          {currentStep?.type === 'mission' ? (
            <button
              type="button"
              onClick={() => {
                soundManager.playSfx('click');
                setStepIdx(0);
              }}
              className="cyber-clip-sm inline-flex items-center gap-1.5 border border-slate-300 bg-[var(--bg-card)] px-3 py-1.5 text-xs font-bold text-[var(--text-main)] hover:border-sky-300 dark:border-sky-300/35 sm:text-sm"
            >
              <BookOpen className="h-4 w-4 text-sky-600 dark:text-sky-300" />
              <span>스토리 다시보기</span>
            </button>
          ) : (
            <div className="hidden w-24 sm:block" />
          )}
        </div>

        {(currentStep?.type === 'dialogue' || currentStep?.type === 'choice') && (
          <VnStage
            key={stage.stageId}
            steps={steps}
            currentStepIdx={stepIdx}
            defaultBackground={stage.background}
            guideMode={guideMode}
            onAdvance={handleAdvance}
            onBack={handleBack}
            onJumpToMission={handleJumpToMission}
          />
        )}

        {currentStep?.type === 'mission' && missionStep?.type === 'mission' && (
          <MissionWorkspace
            key={stage.stageId}
            stage={stage}
            mission={missionStep}
            nextStageId={nextStageId}
            nextStageChapterId={nextStageChapterId}
            initialTargetHtml={initialTargetHtml}
            hintsOpened={hintsOpened}
            onOpenHint={handleOpenHint}
            onClearedNavigate={handleClearedNavigate}
          />
        )}

        {currentStep && !isPlayable(currentStep) && (
          <div className="card-game cyber-clip mx-auto max-w-md space-y-4 p-8 text-center">
            <p className="text-base font-bold">이 스테이지의 이야기를 모두 마쳤습니다.</p>
            <GameButton href={nextStageId ? `/play/${nextStageId}` : '/map'} variant="gold">
              {nextStageId ? '다음 스테이지로' : '연대기 맵으로'}
            </GameButton>
          </div>
        )}
      </main>
    </div>
  );
}
