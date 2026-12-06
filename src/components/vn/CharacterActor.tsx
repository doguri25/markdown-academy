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
  className?: string;
}

const MULTI_STEP = new Set(['nod', 'jump', 'shake', 'surprised', 'wave', 'cheer', 'ponder', 'present']);

/** Maps an action (or, when idle, the expression) to a pure-CSS keyframe class. */
function getActionClass(action: ActionType, expression: Expression): string {
  let name: string;
  switch (action) {
    case 'enter-left':
    case 'enter-right':
    case 'nod':
    case 'jump':
    case 'shake':
    case 'lean-in':
    case 'step-back':
    case 'wave':
    case 'cheer':
    case 'ponder':
    case 'present':
      name = action;
      break;
    default:
      if (expression === 'happy' || expression === 'celebrate' || expression === 'encouraging')
        name = 'happy';
      else if (
        expression === 'surprised' ||
        expression === 'thinking' ||
        expression === 'serious' ||
        expression === 'confident'
      )
        name = expression;
      else name = 'idle';
  }
  return `vn-act vn-act-${name}${MULTI_STEP.has(name) ? ' vn-act-multi' : ''}`;
}

function getImageToneClass(expression: Expression): string {
  switch (expression) {
    case 'serious':
      return 'contrast-105 saturate-95';
    case 'happy':
    case 'celebrate':
      return 'brightness-105 saturate-110';
    case 'thinking':
      return 'brightness-97 saturate-95';
    default:
      return '';
  }
}

function EmotionCue({ expression, accentHex }: { expression: Expression; accentHex: string }) {
  if (expression === 'surprised') {
    return (
      <div
        aria-hidden="true"
        data-vn-emote="surprised"
        style={{ borderColor: accentHex, color: accentHex }}
        className="vn-emote-pop cyber-clip-sm pointer-events-none absolute right-2 top-3 z-30 flex h-8 w-8 items-center justify-center border bg-[#0B1020]/95 font-mono text-lg font-black shadow-lg"
      >
        !
      </div>
    );
  }
  if (expression === 'thinking') {
    return (
      <div
        aria-hidden="true"
        data-vn-emote="thinking"
        style={{ borderColor: accentHex, color: accentHex }}
        className="vn-emote-pop cyber-clip-sm pointer-events-none absolute right-2 top-3 z-30 flex h-8 w-8 items-center justify-center border bg-[#0B1020]/95 font-mono text-lg font-black shadow-lg"
      >
        ?
      </div>
    );
  }
  if (expression === 'happy' || expression === 'celebrate' || expression === 'encouraging') {
    return (
      <div
        aria-hidden="true"
        data-vn-emote={expression}
        style={{ color: accentHex }}
        className="vn-emote-pop pointer-events-none absolute right-2 top-3 z-30 flex items-center gap-0.5 drop-shadow-[0_2px_8px_rgba(232,197,107,0.75)]"
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current">
          <path d="M12 1.5l2.4 7.1 7.1 2.4-7.1 2.4L12 20.5l-2.4-7.1L2.5 11l7.1-2.4z" />
        </svg>
        <svg viewBox="0 0 24 24" className="-ml-1.5 -mt-4 h-3.5 w-3.5 fill-current opacity-85">
          <path d="M12 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
        </svg>
      </div>
    );
  }
  return null;
}

export const CharacterActor = memo(function CharacterActor({
  speakerId,
  name,
  expression,
  action = 'none',
  beatKey,
  dimmed = false,
  className = '',
}: CharacterActorProps) {
  const src = getCharacterPortrait(speakerId, expression);
  if (!src) return null;

  const meta = EXPRESSION_META[expression];

  return (
    <div
      data-dimmed={dimmed ? 'true' : 'false'}
      className={`vn-actor-shell relative flex min-w-0 items-end justify-center ${dimmed ? 'z-10' : 'z-20'}`}
    >
      {/* Re-keyed on each dialogue beat so the CSS gesture replays vividly */}
      <div
        key={dimmed ? 'dim' : `${beatKey ?? ''}-${action}-${expression}`}
        className={`relative flex min-w-0 items-end justify-center ${dimmed ? '' : getActionClass(action, expression)}`}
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

        <div className={dimmed ? 'flex items-end justify-center' : 'vn-idle-breathe flex items-end justify-center'}>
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
