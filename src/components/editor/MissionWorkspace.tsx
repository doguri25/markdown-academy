'use client';

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  Eye,
  HelpCircle,
  Lightbulb,
  ListChecks,
  PenLine,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import type { StageScript, StageStep } from '@/engine/vn/types';
import { renderMarkdownToHtml } from '@/engine/markdown/pipeline';
import { gradeMarkdown, type GradeResult } from '@/engine/markdown/grader';
import { soundManager } from '@/engine/vn/soundManager';
import { renderInlineMarkdownText } from '@/lib/formatInlineMarkdown';
import { assetPath } from '@/lib/assetPath';
import { useAuthStore } from '@/stores/useAuthStore';
import { GameButton } from '@/components/game-ui/GameButton';
import { CelebrationOverlay } from '@/components/game-ui/CelebrationOverlay';
import { EditorHistoryButtons } from '@/components/editor/EditorHistoryButtons';
import { MobileSymbolToolbar } from '@/components/editor/MobileSymbolToolbar';

const MarkdownEditor = dynamic(
  () => import('@/components/editor/MarkdownEditor').then((m) => m.MarkdownEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[260px] items-center justify-center rounded-lg border border-amber-500/25 bg-[var(--bg-muted)] text-sm font-bold">
        문서 에디터 불러오는 중...
      </div>
    ),
  }
);

type MissionStep = Extract<StageStep, { type: 'mission' }>;
type RewardStep = Extract<StageStep, { type: 'reward' }>;

const MarkdownPreview = memo(function MarkdownPreview({ html }: { html: string }) {
  return (
    <div
      className="md-prose min-h-[240px] flex-1 overflow-auto rounded-lg bg-[var(--bg-canvas)] p-4 lg:min-h-0"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

function getClearCompanionPortrait(chapterId: number, isBoss: boolean): { src: string; alt: string } {
  if (chapterId <= 2) {
    return { src: assetPath('/assets/chars/luna-happy.webp'), alt: '축하하는 루나' };
  }
  if (chapterId <= 4) {
    return { src: assetPath('/assets/chars/sera-default.webp'), alt: '축하하는 세라' };
  }
  if (chapterId === 5) {
    return { src: assetPath('/assets/chars/kain-happy.webp'), alt: '축하하는 마스터 케인' };
  }
  return isBoss
    ? { src: assetPath('/assets/chars/kain-confident.webp'), alt: '축하하는 마스터 케인' }
    : { src: assetPath('/assets/chars/pico-happy.webp'), alt: '축하하는 피코' };
}

interface MissionWorkspaceProps {
  stage: StageScript;
  mission: MissionStep;
  nextStageId?: string;
  /** Chapter of the next stage (resolved on the server so we don't ship the full curriculum). */
  nextStageChapterId?: number;
  /** Pre-rendered target preview HTML (server-side). Falls back to client render when absent. */
  initialTargetHtml?: string;
  hintsOpened?: number;
  onOpenHint?: () => void;
  onClearedNavigate: (nextStageId?: string) => void;
}

export function MissionWorkspace({
  stage,
  mission,
  nextStageId,
  nextStageChapterId,
  initialTargetHtml,
  hintsOpened: externalHintsOpened,
  onOpenHint,
  onClearedNavigate,
}: MissionWorkspaceProps) {
  const remoteDraftContent = useAuthStore((s) => s.drafts[stage.stageId]?.content);
  const saveDraft = useAuthStore((s) => s.saveDraft);
  const recordMistake = useAuthStore((s) => s.recordMistake);
  const completeStage = useAuthStore((s) => s.completeStage);

  const [code, setCode] = useState(
    () => useAuthStore.getState().drafts[stage.stageId]?.content ?? mission.starterCode
  );
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [showTargetPreview, setShowTargetPreview] = useState(false);
  const [internalHintsOpened, setInternalHintsOpened] = useState(0);
  const [fontSize, setFontSize] = useState(16);
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [gradeAttempt, setGradeAttempt] = useState(0);
  const [gradeResult, setGradeResult] = useState<GradeResult | null>(null);
  const [clearModal, setClearModal] = useState<{
    stars: 1 | 2 | 3;
    xpEarned: number;
    leveledUp: boolean;
    newRankLevel: number;
    hintsUsedAtClear: number;
    lintWarnings: GradeResult['lintWarnings'];
  } | null>(null);

  const hintsOpened = externalHintsOpened ?? internalHintsOpened;

  const actionHandlerRef = useRef<((key: string) => void) | null>(null);
  const isDirtyRef = useRef(false);
  const lastSavedCodeRef = useRef(code);
  const codeRef = useRef(code);
  codeRef.current = code;

  const flushDraft = useCallback(() => {
    if (!isDirtyRef.current || codeRef.current === lastSavedCodeRef.current) return;
    lastSavedCodeRef.current = codeRef.current;
    void saveDraft(stage.stageId, codeRef.current);
  }, [saveDraft, stage.stageId]);

  // Never lose the last <1.5s of typing when leaving the mission (navigation / unmount)
  const flushDraftRef = useRef(flushDraft);
  flushDraftRef.current = flushDraft;
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushDraftRef.current();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flushDraftRef.current();
    };
  }, []);

  // Sync hydrated remote draft if user hasn't started editing yet
  useEffect(() => {
    if (!isDirtyRef.current && remoteDraftContent !== undefined && remoteDraftContent !== code) {
      lastSavedCodeRef.current = remoteDraftContent;
      setCode(remoteDraftContent);
    }
  }, [remoteDraftContent, code]);

  // Only auto-save drafts after genuine user edits
  useEffect(() => {
    if (!isDirtyRef.current || code === lastSavedCodeRef.current) return;
    const timer = window.setTimeout(() => {
      lastSavedCodeRef.current = code;
      void saveDraft(stage.stageId, code);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [code, saveDraft, stage.stageId]);

  const handleCodeChange = useCallback((next: string) => {
    isDirtyRef.current = true;
    setCode(next);
  }, []);

  const deferredCode = useDeferredValue(code);
  const previewHtml = useMemo(() => renderMarkdownToHtml(deferredCode), [deferredCode]);
  const targetHtml = useMemo(
    () =>
      initialTargetHtml ??
      (showTargetPreview ? renderMarkdownToHtml(mission.targetPreviewMarkdown) : ''),
    [initialTargetHtml, showTargetPreview, mission.targetPreviewMarkdown]
  );

  // Live (non-recording) rule check for the mission checklist HUD
  const liveGrade = useMemo(
    () => gradeMarkdown(deferredCode, mission.rules, mission.lintRules ?? [], hintsOpened),
    [deferredCode, mission.rules, mission.lintRules, hintsOpened]
  );
  const livePassedCount = liveGrade.ruleResults.filter((r) => r.passed).length;
  const liveTotal = liveGrade.ruleResults.length;

  const rewardStep = useMemo(
    () => stage.steps.find((s): s is RewardStep => s.type === 'reward'),
    [stage.steps]
  );

  const handleGrade = useCallback(async () => {
    if (isSubmitting || clearModal) return;
    setIsSubmitting(true);
    setGradeAttempt((n) => n + 1);
    try {
      const result = gradeMarkdown(code, mission.rules, mission.lintRules ?? [], hintsOpened);
      setGradeResult(result);

      if (!result.passed) {
        soundManager.playSfx('error');
        flushDraft();
        const firstFail = result.failedChecks[0];
        if (firstFail) {
          void recordMistake({
            syntaxTag: firstFail.syntaxTag,
            chapterId: stage.chapterId,
            lastWrongInput: code.slice(0, 500),
            lastFeedback: firstFail.errorHint,
            resolved: false,
          });
        }
        return;
      }

      const stars = (result.stars || 1) as 1 | 2 | 3;
      const nextChapter =
        nextStageChapterId !== undefined && nextStageChapterId > stage.chapterId
          ? nextStageChapterId
          : stage.isBoss && stage.chapterId < 6
            ? stage.chapterId + 1
            : undefined;

      const { leveledUp, newRankLevel, xpEarned } = await completeStage({
        stageId: stage.stageId,
        chapterId: stage.chapterId,
        stars,
        score: result.score,
        hintsUsed: hintsOpened,
        solution: code,
        xpGain: mission.xpReward,
        nextChapterToUnlock: nextChapter,
        nextStageId,
        stageSyntaxTags: mission.rules.map((r) => r.syntaxTag),
      });

      soundManager.playSfx(leveledUp ? 'levelup' : 'success');
      setClearModal({
        stars,
        xpEarned,
        leveledUp,
        newRankLevel,
        hintsUsedAtClear: hintsOpened,
        lintWarnings: result.lintWarnings,
      });
    } finally {
      setIsSubmitting(false);
    }
  }, [
    isSubmitting,
    clearModal,
    code,
    mission.rules,
    mission.lintRules,
    mission.xpReward,
    hintsOpened,
    stage.chapterId,
    stage.stageId,
    stage.isBoss,
    nextStageId,
    nextStageChapterId,
    flushDraft,
    recordMistake,
    completeStage,
  ]);

  // Clear modal: Escape closes ("다시 다듬기")
  useEffect(() => {
    if (!clearModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setClearModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clearModal]);

  const handleOpenHint = () => {
    if (hintsOpened >= mission.hints.length) return;
    soundManager.playSfx('hint');
    if (onOpenHint) {
      onOpenHint();
    } else {
      setInternalHintsOpened((h) => Math.min(mission.hints.length, h + 1));
    }
  };

  const handleReset = () => {
    if (code !== mission.starterCode && code.trim().length > 0) {
      const ok = window.confirm('작성 중인 내용을 초기 초안으로 되돌릴까요?');
      if (!ok) return;
    }
    soundManager.playSfx('click');
    isDirtyRef.current = true;
    setCode(mission.starterCode);
    setGradeResult(null);
  };

  return (
    <div className="flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:gap-2 lg:overflow-hidden">
      <CelebrationOverlay active={Boolean(clearModal)} />

      {/* Mission Header */}
      <div className="card-game cyber-clip relative shrink-0 p-3.5 lg:px-4 lg:py-2.5">
        <div className="pointer-events-none absolute left-0 top-0 h-1 w-24 bg-amber-300" />
        <div className="flex flex-col gap-2.5 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`cyber-clip-sm shrink-0 px-2.5 py-0.5 font-mono text-xs font-black ${
                  stage.isBoss ? 'bg-rose-600 text-white' : 'bg-amber-300 text-slate-950'
                }`}
              >
                {stage.isBoss ? '길드 심사' : `STAGE ${stage.stageId}`}
              </span>
              <h2 className="text-base font-black tracking-tight md:text-xl">{mission.title}</h2>
            </div>
            <p className="mt-1 break-keep text-xs font-medium leading-relaxed text-[var(--text-sub)] md:text-sm">
              {renderInlineMarkdownText(mission.instruction)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:shrink-0">
            <button
              type="button"
              aria-pressed={showTargetPreview}
              onClick={() => {
                soundManager.playSfx('click');
                const next = !showTargetPreview;
                setShowTargetPreview(next);
                if (next) setMobileTab('preview');
              }}
              className={`cyber-clip-sm inline-flex min-h-[38px] items-center gap-1.5 border px-3 py-1 text-xs font-bold transition md:text-sm ${
                showTargetPreview
                  ? 'border-sky-300 bg-sky-400 text-slate-950'
                  : 'border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
              }`}
            >
              <Eye className="h-4 w-4" />
              <span>{showTargetPreview ? '내 문서 보기' : '목표 예시 보기'}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenHint}
              disabled={hintsOpened >= mission.hints.length}
              className="cyber-clip-sm inline-flex min-h-[38px] items-center gap-1.5 border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-900 disabled:opacity-45 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 md:text-sm"
            >
              <HelpCircle className="h-4 w-4 text-amber-600 dark:text-amber-300" />
              <span>
                단서 ({hintsOpened}/{mission.hints.length})
              </span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="cyber-clip-sm inline-flex min-h-[38px] items-center gap-1 border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              title="초기 초안으로 되돌리기"
            >
              <RotateCcw className="h-4 w-4" />
              <span>초기화</span>
            </button>
          </div>
        </div>

        {/* Progressive Hints */}
        {hintsOpened > 0 && (
          <div className="mt-2.5 space-y-1.5 rounded-lg border border-amber-400/45 bg-amber-400/10 p-3 lg:max-h-24 lg:overflow-y-auto">
            {mission.hints.slice(0, hintsOpened).map((hint, i) => (
              <div key={i} className="flex items-start gap-2 text-sm font-medium">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                <div className="min-w-0 flex-1 break-words">
                  <span className="mr-1.5 font-mono text-xs font-black text-amber-800 dark:text-amber-300">
                    단서 {i + 1}:
                  </span>
                  <span className="whitespace-pre-wrap font-mono text-xs md:text-sm">
                    {i === 2 ? hint : renderInlineMarkdownText(hint)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Mission Checklist HUD */}
      {liveTotal > 0 && (
        <div
          aria-live="polite"
          className="card-game flex shrink-0 flex-wrap items-center gap-2 px-3 py-1.5"
        >
          <span
            className={`cyber-clip-sm inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1 font-mono text-xs font-black ${
              livePassedCount === liveTotal
                ? 'bg-teal-400 text-slate-950'
                : 'bg-slate-900 text-amber-200 dark:bg-[#0B1020]'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            미션 조건 {livePassedCount}/{liveTotal}
          </span>
          {liveGrade.ruleResults.map((r) => (
            <span
              key={r.index}
              title={!r.passed && r.errorHint ? r.errorHint : undefined}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold transition-colors ${
                r.passed
                  ? 'border-teal-500/50 bg-teal-500/12 text-teal-800 dark:text-teal-200'
                  : 'border-slate-300 bg-[var(--bg-muted)] text-[var(--text-sub)] dark:border-slate-600'
              }`}
            >
              {r.passed ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-300" />
              ) : (
                <Circle className="h-3.5 w-3.5 opacity-60" />
              )}
              <span className="sr-only">{r.passed ? '충족: ' : '미충족: '}</span>
              {r.label}
            </span>
          ))}
          {livePassedCount === liveTotal && liveGrade.lintWarnings.length > 0 && (
            <span
              title={liveGrade.lintWarnings.map((w) => w.message).join('\n')}
              className="inline-flex items-center gap-1 rounded-full border border-amber-400/60 bg-amber-400/10 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:text-amber-200"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              품질 권고 {liveGrade.lintWarnings.length}
            </span>
          )}
        </div>
      )}

      {/* Mobile View Switch Tabs */}
      <div role="tablist" aria-label="작성 / 결과 전환" className="flex gap-2 lg:hidden">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'edit'}
          onClick={() => {
            soundManager.playSfx('click');
            setMobileTab('edit');
          }}
          className={`btn-game flex-1 py-3 text-base ${
            mobileTab === 'edit'
              ? 'border-sky-300/60 bg-indigo-600 text-white'
              : 'border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
          }`}
        >
          <PenLine className="h-5 w-5" />
          작성하기
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'preview'}
          onClick={() => {
            soundManager.playSfx('click');
            setMobileTab('preview');
          }}
          className={`btn-game flex-1 py-3 text-base ${
            mobileTab === 'preview'
              ? 'border-teal-300/60 bg-teal-500 text-slate-950'
              : 'border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
          }`}
        >
          <Eye className="h-5 w-5" />
          결과 보기
        </button>
      </div>

      {/* Split Workspace */}
      <div className="grid grid-cols-1 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-2">
        <div
          className={`card-game min-w-0 flex-col gap-2 overflow-hidden p-3.5 lg:h-full lg:min-h-0 lg:p-3 ${
            mobileTab === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="flex items-center gap-1.5 text-sm font-black text-sky-700 dark:text-sky-300">
              <PenLine className="h-4 w-4" />
              <span>마크다운 원고</span>
            </span>
            <div className="flex items-center gap-1.5">
              <EditorHistoryButtons
                canUndo={historyState.canUndo}
                canRedo={historyState.canRedo}
                actionHandlerRef={actionHandlerRef}
              />
              <button
                type="button"
                aria-label="글자 작게"
                disabled={fontSize <= 13}
                onClick={() => setFontSize((s) => Math.max(13, s - 2))}
                className="rounded border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-900 dark:text-slate-100 disabled:opacity-40"
              >
                가-
              </button>
              <button
                type="button"
                aria-label="글자 크게"
                disabled={fontSize >= 24}
                onClick={() => setFontSize((s) => Math.min(24, s + 2))}
                className="rounded border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-900 dark:text-slate-100 disabled:opacity-40"
              >
                가+
              </button>
            </div>
          </div>

          <MobileSymbolToolbar
            actionHandlerRef={actionHandlerRef}
            highlightedKeys={mission.allowedToolbarKeys}
          />

          <div className="min-h-[240px] flex-1 lg:min-h-0 lg:overflow-hidden">
            <MarkdownEditor
              value={code}
              onChange={handleCodeChange}
              onSubmitShortcut={() => void handleGrade()}
              onHistoryChange={setHistoryState}
              actionHandlerRef={actionHandlerRef}
              fontSize={fontSize}
            />
          </div>
        </div>

        {/* Live Preview */}
        <div
          className={`card-game min-w-0 flex-col overflow-hidden p-3.5 lg:h-full lg:min-h-0 lg:p-3 ${
            mobileTab === 'edit' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="mb-2 flex shrink-0 items-center justify-between border-b border-amber-500/20 pb-1.5">
            <span className="flex items-center gap-1.5 text-sm font-black text-teal-700 dark:text-teal-300">
              <Eye className="h-4 w-4" />
              <span>{showTargetPreview ? '목표 예시 미리보기' : '실시간 결과'}</span>
            </span>
            <span className="cyber-clip-sm bg-teal-500/15 px-2.5 py-0.5 text-xs font-bold text-teal-800 dark:text-teal-200">
              실시간 반영
            </span>
          </div>
          <MarkdownPreview html={showTargetPreview ? targetHtml : previewHtml} />
        </div>
      </div>

      {/* Borderless Pico Diagnostic Report */}
      {gradeResult && !gradeResult.passed && (
        <div className="card-game shrink-0 border-rose-500/55 bg-rose-500/10 p-3 lg:max-h-28 lg:overflow-y-auto">
          <div className="flex items-end gap-3">
            <img
              key={`pico-diag-${gradeAttempt}`}
              src={assetPath(
                gradeResult.score < 50
                  ? '/assets/chars/pico-surprised.webp'
                  : '/assets/chars/pico-thinking.webp'
              )}
              alt="피코"
              decoding="async"
              className={`vn-sprite-mask vn-act ${
                gradeResult.score < 50 ? 'vn-act-flustered vn-act-multi' : 'vn-act-ponder'
              } hidden h-20 w-auto shrink-0 object-contain object-bottom sm:block lg:h-16`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="cyber-clip-sm bg-rose-600 px-2.5 py-0.5 text-xs font-black text-white">
                  문법 검증 리포트 · 피코
                </span>
                <span className="text-xs font-bold text-rose-800 dark:text-rose-200">
                  충족률 {gradeResult.score}% · 오답 노트에 기록되었습니다.
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-sm font-bold text-rose-950 dark:text-rose-100">
                {gradeResult.failedChecks.map((fc, idx) => (
                  <li key={idx}>• {renderInlineMarkdownText(fc.errorHint)}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {gradeResult && gradeResult.passed && gradeResult.lintWarnings.length > 0 && !clearModal && (
        <div className="shrink-0 rounded-lg border border-amber-400/50 bg-amber-400/10 p-2.5 text-xs font-bold text-amber-900 dark:text-amber-200 sm:text-sm">
          <AlertTriangle className="mr-1.5 inline h-4 w-4" />
          품질 린팅 권고: {gradeResult.lintWarnings[0]?.message}
        </div>
      )}

      {/* Action Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-semibold text-[var(--text-sub)]">
          단축키 <kbd className="rounded border px-1.5 py-0.5 font-mono">Ctrl/Cmd + Enter</kbd> 로
          즉시 검증할 수 있습니다.
        </div>
        <GameButton
          variant="gold"
          size="lg"
          disabled={isSubmitting}
          onClick={() => void handleGrade()}
          className="w-full min-w-[240px] sm:w-auto"
        >
          <ShieldCheck className="h-5 w-5" />
          문서 봉인 · 검증하기
        </GameButton>
      </div>

      {/* Clear Modal */}
      {clearModal && (() => {
        const companion = getClearCompanionPortrait(stage.chapterId, stage.isBoss);
        return (
          <div
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setClearModal(null);
            }}
            className="modal-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="mission-clear-title"
              className="modal-card-in card-game cyber-clip max-h-[92dvh] w-full max-w-md overflow-y-auto border-amber-300/55 bg-[#121A30] p-6 text-center text-white"
            >
              <div className="cyber-clip-sm mx-auto mb-2.5 inline-block bg-amber-300 px-3 py-0.5 text-xs font-black text-slate-950">
                검증 통과 · {clearModal.stars === 3 ? 'S등급' : clearModal.stars === 2 ? 'A등급' : 'B등급'}
              </div>
              <div className="relative mx-auto mb-2.5 flex items-end justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-12 bottom-1 top-2 rounded-full bg-amber-300/18 blur-xl"
                />
                <img
                  src={companion.src}
                  alt={companion.alt}
                  decoding="async"
                  className="vn-sprite-mask vn-act vn-act-cheer vn-act-multi relative z-10 h-24 w-auto object-contain object-bottom"
                />
                <span className="relative z-20 -ml-3 mb-1 flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/70 bg-[#0B1020] shadow-lg">
                  {clearModal.leveledUp ? (
                    <Award className="h-4 w-4 text-amber-300" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-teal-400" />
                  )}
                </span>
              </div>
              <h3 id="mission-clear-title" className="text-2xl font-black">문서 검증 통과</h3>
            <p className="mt-1 font-mono text-sm font-bold text-sky-300">
              +{clearModal.xpEarned} XP 획득
              {clearModal.leveledUp && ` · 길드 등급 Lv.${clearModal.newRankLevel} 승급`}
            </p>

            <div className="my-4 flex justify-center gap-2">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-10 w-10 ${
                    s <= clearModal.stars
                      ? 'fill-amber-300 text-amber-400'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>

            {rewardStep && (
              <div className="mb-3 rounded-lg border border-sky-400/35 bg-sky-500/10 p-2.5 text-xs font-bold text-sky-200">
                <Sparkles className="mr-1 inline h-3.5 w-3.5 text-amber-300" />
                {renderInlineMarkdownText(rewardStep.summaryMessage)}
              </div>
            )}

            {clearModal.lintWarnings.length > 0 ? (
              <div className="mb-4 rounded-lg border border-amber-400/40 bg-amber-400/10 p-3 text-left text-xs font-bold text-amber-200">
                <div className="font-black">품질 개선 제안 (3성 S등급 조건):</div>
                {clearModal.lintWarnings.map((w, i) => (
                  <div key={i}>• {w.message}</div>
                ))}
              </div>
            ) : clearModal.stars < 3 || clearModal.hintsUsedAtClear > 0 ? (
              <div className="mb-4 rounded-lg border border-sky-400/40 bg-sky-400/10 p-3 text-xs font-bold text-sky-200">
                단서 {clearModal.hintsUsedAtClear}회를 참고해 문법을 통과했습니다. 단서 없이 다시 도전하면 3성(S등급)을 달성할 수 있어요!
              </div>
            ) : (
              <div className="mb-4 rounded-lg border border-teal-400/40 bg-teal-400/10 p-3 text-xs font-bold text-teal-200">
                단서 미사용 및 린팅 규율을 모두 충족한 최고 등급(S등급) 문서입니다.
              </div>
            )}

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <GameButton
                  variant="neutral"
                  size="md"
                  className="flex-1"
                  onClick={() => setClearModal(null)}
                >
                  다시 다듬기
                </GameButton>
                <GameButton
                  variant="gold"
                  size="md"
                  className="flex-[1.5]"
                  onClick={() => onClearedNavigate(nextStageId)}
                >
                  {nextStageId ? '다음 스테이지' : '수료증 발급'}
                  <ArrowRight className="h-5 w-5" />
                </GameButton>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
