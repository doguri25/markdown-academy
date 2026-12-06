'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, FastForward, MapPin, MessageSquareText, ScrollText } from 'lucide-react';
import {
  BACKGROUNDS,
  CHARACTERS,
  EXPRESSION_META,
  getCharacterPortrait,
  type ActionType,
  type BackgroundId,
  type CharacterId,
  type Expression,
  type StageStep,
} from '@/engine/vn/types';
import { soundManager } from '@/engine/vn/soundManager';
import { renderInlineMarkdownText } from '@/lib/formatInlineMarkdown';
import { GameButton } from '@/components/game-ui/GameButton';
import { CharacterActor } from '@/components/vn/CharacterActor';

interface VnStageProps {
  steps: StageStep[];
  currentStepIdx: number;
  defaultBackground: BackgroundId;
  guideMode: 'friendly' | 'fast';
  onAdvance: () => void;
  onBack?: () => void;
  onJumpToMission: () => void;
}

type ChoiceOption = Extract<StageStep, { type: 'choice' }>['options'][number];

export interface CastSlotState {
  charId: CharacterId;
  expression: Expression;
  action: ActionType;
  lastSpokenStep: number;
}

export function computeDualStageSlots(steps: StageStep[], currentStepIdx: number) {
  let left = null as CastSlotState | null;
  let right = null as CastSlotState | null;
  let lastSpeaker: CharacterId | null = null;

  for (let i = 0; i <= currentStepIdx; i++) {
    const s = steps[i];
    if (!s || (s.type !== 'dialogue' && s.type !== 'choice')) continue;

    const exp: Expression = s.type === 'dialogue' ? s.expression ?? 'default' : 'default';
    const act: ActionType = s.type === 'dialogue' ? s.action ?? 'none' : 'none';
    const lExp: Expression | undefined = s.type === 'dialogue' ? s.listenerExpression : undefined;
    const lAct: ActionType = s.type === 'dialogue' ? s.listenerAction ?? 'none' : 'none';

    if (s.cast) {
      const prevLeft: CastSlotState | null = left;
      const prevRight: CastSlotState | null = right;
      if (s.cast.left) {
        const isSpeaking = s.speaker === s.cast.left;
        left = {
          charId: s.cast.left,
          expression: isSpeaking
            ? exp
            : lExp ?? (prevLeft?.charId === s.cast.left ? prevLeft.expression : 'default'),
          action: isSpeaking ? act : lAct,
          lastSpokenStep: isSpeaking ? i : prevLeft?.lastSpokenStep ?? i,
        };
      } else {
        left = null;
      }
      if (s.cast.right) {
        const isSpeaking = s.speaker === s.cast.right;
        right = {
          charId: s.cast.right,
          expression: isSpeaking
            ? exp
            : lExp ?? (prevRight?.charId === s.cast.right ? prevRight.expression : 'default'),
          action: isSpeaking ? act : lAct,
          lastSpokenStep: isSpeaking ? i : prevRight?.lastSpokenStep ?? i,
        };
      } else {
        right = null;
      }
      if (s.speaker !== 'narrator') {
        lastSpeaker = s.speaker;
      }
      continue;
    }

    if (s.speaker === 'narrator') continue;

    let speakingSlot: 'left' | 'right' = 'left';
    if (left && left.charId === s.speaker) {
      left = { charId: s.speaker, expression: exp, action: act, lastSpokenStep: i };
      speakingSlot = 'left';
    } else if (right && right.charId === s.speaker) {
      right = { charId: s.speaker, expression: exp, action: act, lastSpokenStep: i };
      speakingSlot = 'right';
    } else if (!left && !right) {
      if (act === 'enter-right') {
        right = { charId: s.speaker, expression: exp, action: act, lastSpokenStep: i };
        speakingSlot = 'right';
      } else {
        left = { charId: s.speaker, expression: exp, action: act, lastSpokenStep: i };
        speakingSlot = 'left';
      }
    } else if (!left) {
      left = { charId: s.speaker, expression: exp, action: act, lastSpokenStep: i };
      speakingSlot = 'left';
    } else if (!right) {
      right = { charId: s.speaker, expression: exp, action: act, lastSpokenStep: i };
      speakingSlot = 'right';
    } else {
      // Replace whichever slot was NOT the immediately preceding speaker
      if (lastSpeaker === left.charId) {
        right = { charId: s.speaker, expression: exp, action: act, lastSpokenStep: i };
        speakingSlot = 'right';
      } else {
        left = { charId: s.speaker, expression: exp, action: act, lastSpokenStep: i };
        speakingSlot = 'left';
      }
    }

    if (speakingSlot === 'left' && right) {
      right = { ...right, expression: lExp ?? right.expression, action: lAct };
    } else if (speakingSlot === 'right' && left) {
      left = { ...left, expression: lExp ?? left.expression, action: lAct };
    }

    lastSpeaker = s.speaker;
  }

  return { left, right };
}

interface DialogueConsoleProps {
  speakerName: string;
  speakerRole: string;
  accentColor: string;
  expMeta: { labelKo: string; accentHex: string };
  rawText: string;
  guideMode: 'friendly' | 'fast';
  stepType: 'dialogue' | 'choice';
  canBack: boolean;
  isChoiceSelected: boolean;
  choiceCorrect?: boolean;
  showLog: boolean;
  onTypingChange?: (typing: boolean) => void;
  onAdvanceStep: () => void;
  onBack?: () => void;
}

const DialogueConsole = memo(function DialogueConsole({
  speakerName,
  speakerRole,
  accentColor,
  expMeta,
  rawText,
  guideMode,
  stepType,
  canBack,
  isChoiceSelected,
  choiceCorrect,
  showLog,
  onTypingChange,
  onAdvanceStep,
  onBack,
}: DialogueConsoleProps) {
  const [typedLen, setTypedLen] = useState(0);
  const rafIdRef = useRef(0);

  // Parent re-keys this console per step/choice, so typedLen always starts at 0
  // on a fresh line (no 1-frame flash of the full previous text).
  useEffect(() => {
    if (!rawText) return;

    const charIntervalMs = guideMode === 'fast' ? 12 : 22;
    const charsPerStep = guideMode === 'fast' ? 3 : 2;
    let currentLen = 0;
    let lastTick = performance.now();

    const frame = (now: number) => {
      if (now - lastTick >= charIntervalMs) {
        const stepsDue = Math.max(1, Math.floor((now - lastTick) / charIntervalMs));
        lastTick = now;
        currentLen = Math.min(rawText.length, currentLen + stepsDue * charsPerStep);
        setTypedLen(currentLen);
        if (currentLen >= rawText.length) {
          rafIdRef.current = 0;
          return; // typing finished — stop the rAF loop
        }
      }
      rafIdRef.current = window.requestAnimationFrame(frame);
    };

    rafIdRef.current = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = 0;
    };
  }, [rawText, guideMode]);

  const isTyping = typedLen < rawText.length;
  const visibleSlice = isTyping ? rawText.slice(0, typedLen) : rawText;

  useEffect(() => {
    onTypingChange?.(isTyping);
    return () => onTypingChange?.(false);
  }, [isTyping, onTypingChange]);

  const handleNext = useCallback(() => {
    if (isTyping) {
      if (rafIdRef.current) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
      }
      setTypedLen(rawText.length);
      return;
    }
    if (stepType === 'dialogue' || (stepType === 'choice' && isChoiceSelected)) {
      soundManager.playSfx('click');
      onAdvanceStep();
    }
  }, [isTyping, rawText.length, stepType, isChoiceSelected, onAdvanceStep]);

  const handleNextRef = useRef(handleNext);
  handleNextRef.current = handleNext;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showLog || e.repeat) return;
      if (e.key !== ' ' && e.key !== 'Enter') return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        target.dataset.vnConsole !== 'true' &&
        (target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      e.preventDefault();
      handleNextRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showLog]);

  return (
    <div
      data-vn-console="true"
      onClick={handleNext}
      className="relative z-20 -mt-8 w-full shrink-0 cursor-pointer border-t border-amber-300/45 bg-gradient-to-t from-[#070B16] via-[#0B1020] to-[#0F172A]/96 px-5 py-4 text-white transition-colors hover:border-amber-200/75 md:px-8 lg:py-3.5"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="cyber-clip-sm border border-white/20 px-3.5 py-1 text-sm md:text-base font-black text-white shadow-md"
              style={{ backgroundColor: accentColor }}
            >
              {speakerName}
            </span>
            <span className="text-xs md:text-sm font-semibold text-slate-300">{speakerRole}</span>
            <span
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
              style={{
                borderColor: expMeta.accentHex,
                color: expMeta.accentHex,
                backgroundColor: 'rgba(11, 16, 32, 0.85)',
              }}
            >
              {expMeta.labelKo}
            </span>
          </div>

          {isChoiceSelected && (
            <span
              className={`cyber-clip-sm px-3 py-0.5 text-xs font-black ${
                choiceCorrect ? 'bg-teal-400 text-slate-950' : 'bg-amber-300 text-slate-950'
              }`}
            >
              {choiceCorrect ? '정확한 분석' : '보충 해설'}
            </span>
          )}
        </div>

        <p className="min-h-[3.5rem] text-base font-medium leading-[1.65] text-slate-100 md:text-lg lg:min-h-[3.4rem]">
          {renderInlineMarkdownText(visibleSlice)}
          {isTyping && (
            <span className="ml-1 inline-block h-5 w-1.5 animate-pulse bg-amber-300 align-middle" />
          )}
        </p>

        <div className="mt-2 flex items-center justify-between gap-3">
          <div>
            {canBack && onBack && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundManager.playSfx('click');
                  onBack();
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-xs font-bold text-slate-300 hover:border-amber-300/60 hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>이전 대사</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label={isTyping ? '대사 전체 보기' : '다음 대사로 진행'}
            className="inline-flex items-center gap-2 rounded px-1.5 py-0.5 text-xs font-bold tracking-wide text-amber-200 hover:bg-white/10"
          >
            <span>{isTyping ? '전체 문장 보기' : '다음 (Space / 탭)'}</span>
            <span className="vn-diamond-bounce text-amber-300">◆</span>
          </button>
        </div>
      </div>
    </div>
  );
});

export function VnStage({
  steps,
  currentStepIdx,
  defaultBackground,
  guideMode,
  onAdvance,
  onBack,
  onJumpToMission,
}: VnStageProps) {
  const step = steps[currentStepIdx];
  const [choiceSelection, setChoiceSelection] = useState<{
    stepIdx: number;
    label: string;
    reactionText: string;
    reactionExpression: Expression;
    reactionAction?: ActionType;
    listenerExpression?: Expression;
    listenerAction?: ActionType;
    isCorrect: boolean;
  } | null>(null);
  const [answeredChoices, setAnsweredChoices] = useState<
    Record<number, { label: string; reactionText: string }>
  >({});
  const [showLog, setShowLog] = useState(false);
  const [isDialogueTyping, setIsDialogueTyping] = useState(false);

  const selectedChoice =
    choiceSelection && choiceSelection.stepIdx === currentStepIdx ? choiceSelection : null;

  useEffect(() => {
    if (!showLog) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowLog(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [showLog]);

  const { left, right } = useMemo(
    () => computeDualStageSlots(steps, currentStepIdx),
    [steps, currentStepIdx]
  );

  const hasMissionAhead = useMemo(
    () => steps.slice(currentStepIdx + 1).some((s) => s.type === 'mission'),
    [steps, currentStepIdx]
  );

  const pastEntries = useMemo(() => {
    if (!showLog) return [];
    const list: Array<{ id: string; speakerName: string; text: string }> = [];
    for (let i = 0; i <= currentStepIdx; i++) {
      const s = steps[i];
      if (!s) continue;
      if (s.type === 'dialogue') {
        list.push({
          id: s.id,
          speakerName: CHARACTERS[s.speaker].name,
          text: guideMode === 'fast' && s.fastModeText ? s.fastModeText : s.text,
        });
      } else if (s.type === 'choice' && answeredChoices[i]) {
        list.push({
          id: `${s.id}-c`,
          speakerName: `${CHARACTERS[s.speaker].name} · 선택지`,
          text: `선택: ${answeredChoices[i]!.label} → ${answeredChoices[i]!.reactionText}`,
        });
      }
    }
    return list;
  }, [showLog, steps, currentStepIdx, guideMode, answeredChoices]);

  const handleAdvanceStep = useCallback(() => {
    setChoiceSelection(null);
    onAdvance();
  }, [onAdvance]);

  const handleBack = useCallback(() => {
    setChoiceSelection(null);
    onBack?.();
  }, [onBack]);

  const handleChoose = useCallback(
    (opt: ChoiceOption) => {
      soundManager.playSfx(opt.isCorrect ? 'success' : 'hint');
      setChoiceSelection({
        stepIdx: currentStepIdx,
        label: opt.label,
        reactionText: opt.reactionText,
        reactionExpression: opt.reactionExpression,
        reactionAction: opt.reactionAction,
        listenerExpression: opt.listenerExpression,
        listenerAction: opt.listenerAction,
        isCorrect: opt.isCorrect,
      });
      setAnsweredChoices((prev) => ({
        ...prev,
        [currentStepIdx]: { label: opt.label, reactionText: opt.reactionText },
      }));
    },
    [currentStepIdx]
  );

  const pendingChoiceOptions =
    step?.type === 'choice' && !selectedChoice ? step.options : null;

  // 1–9 keyboard shortcuts for choice blades
  useEffect(() => {
    if (!pendingChoiceOptions || showLog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!/^[1-9]$/.test(e.key)) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      const opt = pendingChoiceOptions[Number(e.key) - 1];
      if (!opt) return;
      e.preventDefault();
      handleChoose(opt);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingChoiceOptions, showLog, handleChoose]);

  // Preload upcoming step portraits so expression swaps never flicker
  useEffect(() => {
    const urls = new Set<string>();
    for (let offset = 1; offset <= 2; offset++) {
      const next = steps[currentStepIdx + offset];
      if (!next || next.type === 'mission' || next.type === 'reward') continue;
      if (next.type === 'dialogue') {
        const u = getCharacterPortrait(next.speaker, next.expression ?? 'default');
        if (u) urls.add(u);
        if (next.listenerExpression && next.cast) {
          const partner =
            next.cast.left && next.cast.left !== next.speaker
              ? next.cast.left
              : next.cast.right && next.cast.right !== next.speaker
                ? next.cast.right
                : undefined;
          if (partner) {
            const lu = getCharacterPortrait(partner, next.listenerExpression);
            if (lu) urls.add(lu);
          }
        }
      } else if (next.type === 'choice') {
        for (const opt of next.options) {
          const u = getCharacterPortrait(next.speaker, opt.reactionExpression);
          if (u) urls.add(u);
          if (opt.listenerExpression && next.cast) {
            const partner =
              next.cast.left && next.cast.left !== next.speaker
                ? next.cast.left
                : next.cast.right && next.cast.right !== next.speaker
                  ? next.cast.right
                  : undefined;
            if (partner) {
              const lu = getCharacterPortrait(partner, opt.listenerExpression);
              if (lu) urls.add(lu);
            }
          }
        }
      }
    }
    urls.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, [steps, currentStepIdx]);

  if (!step || (step.type !== 'dialogue' && step.type !== 'choice')) {
    return null;
  }

  const rawText =
    step.type === 'dialogue'
      ? guideMode === 'fast' && step.fastModeText
        ? step.fastModeText
        : step.text
      : selectedChoice?.reactionText ?? '';

  const bgId: BackgroundId = step.background ?? defaultBackground;
  const bg = BACKGROUNDS[bgId];
  const speakerId: CharacterId = step.speaker;
  const speaker = CHARACTERS[speakerId];
  const expression: Expression =
    selectedChoice?.reactionExpression ??
    (step.type === 'dialogue' ? step.expression ?? 'default' : 'default');
  const expMeta = EXPRESSION_META[expression];

  const isDualCast = Boolean(left && right);
  const showChoiceOverlay = step.type === 'choice' && !selectedChoice;
  const beatKey = `${currentStepIdx}-${selectedChoice?.label ?? ''}`;
  const reactionAction: ActionType | undefined = selectedChoice
    ? selectedChoice.reactionAction ?? (selectedChoice.isCorrect ? 'cheer' : 'nod')
    : undefined;
  const activeTyping = isDialogueTyping && !showChoiceOverlay && speakerId !== 'narrator';

  return (
    <div className="cyber-clip relative flex min-h-[74dvh] w-full flex-col justify-between overflow-hidden border border-amber-300/35 bg-[#0B1020] shadow-[0_20px_50px_rgba(2,6,23,0.65)] lg:min-h-0 lg:flex-1">
      {/* Background Artwork */}
      <Image
        src={bg.image}
        alt={bg.title}
        fill
        priority
        className="object-cover object-center transition-opacity duration-300"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B1020] via-[#0B1020]/20 to-[#0B1020]/60" />

      {/* Top Location & Control Strip */}
      <div className="relative z-30 flex shrink-0 flex-wrap items-center justify-between gap-2 p-2.5 sm:p-3">
        <div className="cyber-clip-sm inline-flex items-center gap-2 border border-amber-300/35 bg-[#0B1020]/90 px-3 py-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span className="whitespace-nowrap text-xs font-bold text-amber-100">
            {bg.sectorCode}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('click');
              setShowLog(true);
            }}
            className="cyber-clip-sm inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap border border-slate-400/35 bg-[#0B1020]/90 px-3 py-1.5 text-xs font-bold text-slate-100 hover:border-amber-300/70"
          >
            <ScrollText className="h-3.5 w-3.5 text-sky-300" />
            <span>대화 기록</span>
          </button>

          {hasMissionAhead && (
            <button
              type="button"
              onClick={() => {
                soundManager.playSfx('choice');
                onJumpToMission();
              }}
              className="btn-game min-h-[38px] whitespace-nowrap border-amber-200/75 bg-gradient-to-r from-amber-300 to-amber-400 px-3.5 py-1.5 text-xs font-black text-slate-950"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span>바로 미션하기</span>
            </button>
          )}
        </div>
      </div>

      {/* Borderless Character Stage (Single Centered OR Dual Left/Right Standing) */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-end overflow-hidden">
        <div
          className={`pointer-events-none relative flex w-full max-w-5xl items-end ${
            showChoiceOverlay ? 'pb-36 sm:pb-40' : ''
          } ${isDualCast ? 'justify-between gap-2 px-2 sm:px-10 md:px-16' : 'justify-center px-4'}`}
        >
          {/* Left Character Slot */}
          {left && (
            <div className={isDualCast ? 'flex max-w-[48%] min-w-0 justify-center' : 'flex justify-center'}>
              <CharacterActor
                key={`left-${left.charId}`}
                speakerId={left.charId}
                name={CHARACTERS[left.charId].name}
                expression={
                  left.charId === speakerId
                    ? expression
                    : selectedChoice?.listenerExpression ?? left.expression
                }
                action={
                  left.charId === speakerId
                    ? reactionAction ?? left.action
                    : selectedChoice?.listenerAction ?? left.action
                }
                beatKey={beatKey}
                dimmed={speakerId === 'narrator' || (isDualCast && left.charId !== speakerId)}
                isSpeaking={activeTyping && left.charId === speakerId}
                className={
                  isDualCast
                    ? left.charId === speakerId
                      ? 'h-[34vh] sm:h-[42vh] lg:h-[min(44dvh,390px)] w-auto'
                      : 'h-[29vh] sm:h-[36vh] lg:h-[min(38dvh,340px)] w-auto'
                    : 'h-[40vh] sm:h-[46vh] lg:h-[min(48dvh,420px)] w-auto'
                }
              />
            </div>
          )}

          {/* Right Character Slot */}
          {right && (
            <div className={isDualCast ? 'flex max-w-[48%] min-w-0 justify-center' : 'flex justify-center'}>
              <CharacterActor
                key={`right-${right.charId}`}
                speakerId={right.charId}
                name={CHARACTERS[right.charId].name}
                expression={
                  right.charId === speakerId
                    ? expression
                    : selectedChoice?.listenerExpression ?? right.expression
                }
                action={
                  right.charId === speakerId
                    ? reactionAction ?? right.action
                    : selectedChoice?.listenerAction ?? right.action
                }
                beatKey={beatKey}
                dimmed={speakerId === 'narrator' || (isDualCast && right.charId !== speakerId)}
                isSpeaking={activeTyping && right.charId === speakerId}
                className={
                  isDualCast
                    ? right.charId === speakerId
                      ? 'h-[34vh] sm:h-[42vh] lg:h-[min(44dvh,390px)] w-auto'
                      : 'h-[29vh] sm:h-[36vh] lg:h-[min(38dvh,340px)] w-auto'
                    : 'h-[40vh] sm:h-[46vh] lg:h-[min(48dvh,420px)] w-auto'
                }
              />
            </div>
          )}
        </div>

        {/* Choice Blades Overlay */}
        {showChoiceOverlay && (
          <div className="absolute inset-x-0 bottom-5 z-30 mx-auto w-full max-w-2xl space-y-2.5 px-4">
            <div className="cyber-clip-sm border border-sky-300/45 bg-[#0B1020]/96 px-5 py-3.5 text-center text-base md:text-lg font-bold text-slate-100 shadow-2xl">
              <MessageSquareText className="mr-2 inline h-5 w-5 text-amber-300" />
              {renderInlineMarkdownText(step.prompt)}
            </div>
            {step.options.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                aria-keyshortcuts={idx < 9 ? String(idx + 1) : undefined}
                onClick={() => handleChoose(opt)}
                className="btn-game w-full justify-start border-amber-300/35 bg-[#121A30]/96 px-5 py-3.5 text-left text-base md:text-lg text-slate-100 hover:border-amber-300 hover:bg-[#192442]"
              >
                <span className="cyber-clip-sm flex h-8 w-8 shrink-0 items-center justify-center bg-amber-300 font-mono text-sm font-black text-slate-950">
                  {idx + 1}
                </span>
                <span>{opt.label}</span>
              </button>
            ))}
            {currentStepIdx > 0 && onBack && (
              <div className="flex justify-start pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSfx('click');
                    handleBack();
                  }}
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-xs font-bold text-slate-300 hover:border-amber-300/60 hover:text-white"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>이전 대사</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Starlit Obsidian Dialogue Console */}
        {(step.type === 'dialogue' || selectedChoice) && (
          <DialogueConsole
            key={`${currentStepIdx}-${selectedChoice?.label ?? ''}`}
            speakerName={speaker.name}
            speakerRole={speaker.role}
            accentColor={speaker.accentColor}
            expMeta={expMeta}
            rawText={rawText}
            guideMode={guideMode}
            stepType={step.type}
            canBack={currentStepIdx > 0 && Boolean(onBack)}
            isChoiceSelected={Boolean(selectedChoice)}
            choiceCorrect={selectedChoice?.isCorrect}
            showLog={showLog}
            onTypingChange={setIsDialogueTyping}
            onAdvanceStep={handleAdvanceStep}
            onBack={onBack ? handleBack : undefined}
          />
        )}
      </div>

      {/* Dialogue History Log Modal */}
      {showLog && (
        <div
          onClick={() => setShowLog(false)}
          className="modal-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="지난 대화 기록"
            onClick={(e) => e.stopPropagation()}
            className="modal-card-in card-game cyber-clip flex max-h-[80vh] w-full max-w-2xl flex-col p-6"
          >
            <div className="mb-4 flex items-center justify-between border-b border-amber-400/25 pb-3">
              <h3 className="flex items-center gap-2 text-xl font-black">
                <ScrollText className="h-5 w-5 text-sky-400" />
                <span>지난 대화 기록</span>
              </h3>
              <GameButton variant="neutral" size="md" onClick={() => setShowLog(false)}>
                닫기 (Esc)
              </GameButton>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {pastEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-amber-400/20 bg-[var(--bg-muted)] p-3.5"
                >
                  <div className="mb-1 text-xs font-black text-sky-700 dark:text-amber-300">
                    {entry.speakerName}
                  </div>
                  <p className="text-sm font-medium leading-relaxed">
                    {renderInlineMarkdownText(entry.text)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
