'use client';

import { memo } from 'react';
import {
  EXPRESSION_META,
  getCharacterPortrait,
  type ActionType,
  type CharacterId,
  type Expression,
} from '@/engine/vn/types';

interface CharacterActorProps {
  speakerId: CharacterId;
  name: string;
  expression: Expression;
  action?: ActionType;
  beatKey?: string | number;
  dimmed?: boolean;
  isSpeaking?: boolean;
  className?: string;
}

const MULTI_STEP = new Set([
  'nod',
  'jump',
  'shake',
  'surprised',
  'wave',
  'cheer',
  'ponder',
  'present',
  'bow',
  'gasp',
  'double-hop',
  'sigh',
  'point',
  'flustered',
  'proud-puff',
  'sway',
  'spotlight',
  'celebrate',
  'excited',
  'amazed',
]);

/** Maps an action (or, when idle, the expression) to a pure-CSS keyframe class. */
function getActionClass(action: ActionType, expression: Expression): string {
  const name =
    action !== 'none'
      ? action
      : expression === 'default'
        ? 'idle'
        : expression;
  return `vn-act vn-act-${name}${MULTI_STEP.has(name) ? ' vn-act-multi' : ''}`;
}

function getIdleClass(expression: Expression, dimmed: boolean, isSpeaking: boolean): string {
  if (dimmed) return 'vn-idle-listener';
  if (isSpeaking) return 'vn-talk-cadence';
  if (
    expression === 'happy' ||
    expression === 'excited' ||
    expression === 'celebrate' ||
    expression === 'proud'
  ) {
    return 'vn-idle-upbeat';
  }
  if (expression === 'thinking' || expression === 'curious') {
    return 'vn-idle-curious';
  }
  if (expression === 'flustered') {
    return 'vn-idle-nervous';
  }
  if (expression === 'serious' || expression === 'confident') {
    return 'vn-idle-poised';
  }
  return 'vn-idle-breathe';
}

function getImageToneClass(expression: Expression): string {
  switch (expression) {
    case 'excited':
    case 'celebrate':
    case 'proud':
      return 'brightness-106 saturate-112';
    case 'happy':
    case 'encouraging':
    case 'relieved':
      return 'brightness-104 saturate-106';
    case 'amazed':
    case 'surprised':
      return 'brightness-105 contrast-105';
    case 'serious':
    case 'confident':
      return 'contrast-106 saturate-95';
    case 'thinking':
    case 'curious':
      return 'brightness-98 saturate-95';
    case 'flustered':
      return 'brightness-98 saturate-92';
    default:
      return '';
  }
}

function EmotionCue({
  expression,
  accentHex,
  compact = false,
}: {
  expression: Expression;
  accentHex: string;
  compact?: boolean;
}) {
  const posClass = compact ? 'right-1 top-2 scale-90 opacity-90' : 'right-2 top-3';

  switch (expression) {
    case 'surprised':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ borderColor: accentHex, color: accentHex }}
          className={`vn-emote-pop cyber-clip-sm pointer-events-none absolute ${posClass} z-30 flex h-8 w-8 items-center justify-center border bg-[#0B1020]/95 font-mono text-lg font-black shadow-lg`}
        >
          !
        </div>
      );
    case 'amazed':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ borderColor: accentHex, color: accentHex }}
          className={`vn-emote-pop cyber-clip-sm pointer-events-none absolute ${posClass} z-30 flex h-8 min-w-[2.25rem] items-center justify-center border bg-[#0B1020]/95 px-1.5 font-mono text-base font-black tracking-tight shadow-[0_0_14px_rgba(253,186,116,0.55)]`}
        >
          !!
        </div>
      );
    case 'thinking':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ borderColor: accentHex, color: accentHex }}
          className={`vn-emote-float cyber-clip-sm pointer-events-none absolute ${posClass} z-30 flex h-8 w-8 items-center justify-center border bg-[#0B1020]/95 font-mono text-lg font-black shadow-lg`}
        >
          ?
        </div>
      );
    case 'curious':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ color: accentHex }}
          className={`vn-emote-float pointer-events-none absolute ${posClass} z-30 drop-shadow-[0_2px_8px_rgba(103,232,249,0.65)]`}
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="2.1">
            <path d="M9 18h6M10 21h4M12 3v2M4.9 6.2l1.4 1.4M19.1 6.2l-1.4 1.4" strokeLinecap="round" />
            <path
              d="M8.5 14.2A4.5 4.5 0 1 1 15.5 14.2c-.6.6-1 1.4-1 2.3h-5c0-.9-.4-1.7-1-2.3z"
              fill="currentColor"
              fillOpacity="0.22"
            />
          </svg>
        </div>
      );
    case 'flustered':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ color: accentHex }}
          className={`vn-emote-sweat pointer-events-none absolute ${posClass} z-30 drop-shadow-[0_2px_8px_rgba(147,197,253,0.7)]`}
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7">
            <path
              d="M12 2.5C12 2.5 18 10.2 18 14.5a6 6 0 1 1-12 0C6 10.2 12 2.5 12 2.5z"
              fill="currentColor"
              fillOpacity="0.88"
              stroke="#0B1020"
              strokeWidth="1.5"
            />
            <path d="M10 13.5a2 2 0 0 0 1.8 2.2" stroke="#E0F2FE" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          </svg>
        </div>
      );
    case 'happy':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ color: accentHex }}
          className={`vn-emote-pop pointer-events-none absolute ${posClass} z-30 flex items-center gap-0.5 drop-shadow-[0_2px_8px_rgba(232,197,107,0.75)]`}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current">
            <path d="M12 1.5l2.4 7.1 7.1 2.4-7.1 2.4L12 20.5l-2.4-7.1L2.5 11l7.1-2.4z" />
          </svg>
          <svg viewBox="0 0 24 24" className="-ml-1.5 -mt-4 h-3.5 w-3.5 fill-current opacity-85">
            <path d="M12 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
          </svg>
        </div>
      );
    case 'excited':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ color: accentHex }}
          className={`vn-emote-bounce pointer-events-none absolute ${posClass} z-30 flex items-center gap-0.5 drop-shadow-[0_2px_10px_rgba(251,191,36,0.8)]`}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current">
            <path d="M10 18.5a2.75 2.75 0 1 1-1.5-2.45V6.2l9-1.9v9.95a2.75 2.75 0 1 1-1.5-2.45V7.1l-6 1.25v10.15z" />
          </svg>
          <svg viewBox="0 0 24 24" className="-ml-1 -mt-4 h-3.5 w-3.5 fill-current">
            <path d="M12 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
          </svg>
        </div>
      );
    case 'celebrate':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ color: accentHex }}
          className={`vn-emote-bounce pointer-events-none absolute ${posClass} z-30 flex items-center drop-shadow-[0_2px_10px_rgba(253,230,138,0.85)]`}
        >
          <svg viewBox="0 0 28 24" className="h-7 w-8 fill-current">
            <path d="M14 2l2.1 5.6 5.9.5-4.5 3.8 1.4 5.8L14 14.6l-4.9 3.1 1.4-5.8L6 8.1l5.9-.5z" />
            <circle cx="4" cy="6" r="1.5" />
            <circle cx="24" cy="5.5" r="1.7" />
          </svg>
        </div>
      );
    case 'proud':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ color: accentHex }}
          className={`vn-emote-pop pointer-events-none absolute ${posClass} z-30 drop-shadow-[0_2px_10px_rgba(250,204,21,0.8)]`}
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current">
            <path d="M3.5 17.5L2.5 7l5.5 4.2L12 4.5l4 6.7L21.5 7l-1 10.5H3.5zm1 2h15v1.5h-15V19.5z" />
          </svg>
        </div>
      );
    case 'encouraging':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ color: accentHex }}
          className={`vn-emote-float pointer-events-none absolute ${posClass} z-30 drop-shadow-[0_2px_10px_rgba(165,180,252,0.8)]`}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current">
            <path d="M12 20.5s-6.8-4.4-8.6-8.7C2 8.5 4.4 5 7.9 5c2 0 3.4 1.1 4.1 2.3C12.7 6.1 14.1 5 16.1 5 19.6 5 22 8.5 20.6 11.8c-1.8 4.3-8.6 8.7-8.6 8.7z" />
          </svg>
        </div>
      );
    case 'relieved':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ color: accentHex }}
          className={`vn-emote-float pointer-events-none absolute ${posClass} z-30 drop-shadow-[0_2px_8px_rgba(110,231,183,0.7)]`}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current" strokeWidth="2.2">
            <path d="M4 11c3-3 6 0 9-3 1.8-1.8 4.2-1.8 6 0" strokeLinecap="round" />
            <path d="M6 16c2.5-2.2 5 .3 7.5-2.2 1.4-1.4 3.4-1.4 4.8 0" strokeLinecap="round" opacity="0.8" />
          </svg>
        </div>
      );
    case 'serious':
    case 'confident':
      return (
        <div
          aria-hidden="true"
          data-vn-emote={expression}
          style={{ color: accentHex }}
          className={`vn-emote-pop pointer-events-none absolute ${posClass} z-30 drop-shadow-[0_2px_8px_rgba(94,234,212,0.6)]`}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current" strokeWidth="2.6">
            <path d="M7 6l5 6-5 6M13 6l5 6-5 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );
    default:
      return null;
  }
}

export const CharacterActor = memo(function CharacterActor({
  speakerId,
  name,
  expression,
  action = 'none',
  beatKey,
  dimmed = false,
  isSpeaking = false,
  className = '',
}: CharacterActorProps) {
  const src = getCharacterPortrait(speakerId, expression);
  if (!src) return null;

  const meta = EXPRESSION_META[expression];
  const hasListenerReaction = dimmed && action !== 'none';
  const showListenerCue = hasListenerReaction && expression !== 'default';
  const actorWrapperKey = dimmed
    ? hasListenerReaction
      ? `dim-${beatKey ?? ''}-${action}-${expression}`
      : 'dim'
    : `${beatKey ?? ''}-${action}-${expression}`;
  const actorActionClass = dimmed
    ? hasListenerReaction
      ? getActionClass(action, expression)
      : ''
    : getActionClass(action, expression);

  return (
    <div
      data-dimmed={dimmed ? 'true' : 'false'}
      data-speaking={!dimmed && isSpeaking ? 'true' : 'false'}
      data-expression={expression}
      className={`vn-actor-shell relative flex min-w-0 items-end justify-center ${dimmed ? 'z-10' : 'z-20'}`}
    >
      {/* Re-keyed on each dialogue beat (or partner reaction) so CSS gestures replay vividly */}
      <div
        key={actorWrapperKey}
        className={`relative flex min-w-0 items-end justify-center ${actorActionClass}`}
      >
        {!dimmed && (
          <>
            {/* Pre-feathered Rim-Light Radial Aura */}
            <div
              aria-hidden="true"
              style={{
                background: `radial-gradient(ellipse at 50% 45%, ${meta.glowColor} 0%, transparent 68%)`,
              }}
              className="pointer-events-none absolute -inset-x-6 bottom-6 top-4 opacity-85 transition-opacity duration-200"
            />
            {/* Lightweight static floor grounding shadow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 h-6 w-3/4 rounded-full bg-black/45"
            />
            <EmotionCue expression={expression} accentHex={meta.accentHex} />
          </>
        )}

        {showListenerCue && (
          <EmotionCue expression={expression} accentHex={meta.accentHex} compact />
        )}

        <div className={`${getIdleClass(expression, dimmed, isSpeaking)} flex items-end justify-center`}>
          <img
            src={src}
            alt={dimmed ? '' : name}
            aria-hidden={dimmed ? true : undefined}
            decoding="async"
            draggable={false}
            className={`vn-sprite-mask pointer-events-none relative z-10 select-none object-contain object-bottom transition-[filter] duration-200 ${
              dimmed ? 'brightness-75 saturate-75' : getImageToneClass(expression)
            } ${className}`}
          />
        </div>
      </div>
    </div>
  );
});
