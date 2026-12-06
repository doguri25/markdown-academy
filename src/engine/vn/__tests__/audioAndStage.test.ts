import { describe, expect, it } from 'vitest';
import { BGM_TRACK_TITLES, getTrackForStage, type BgmTrack } from '@/engine/vn/soundManager';
import { EXPRESSION_META, type ActionType, type Expression } from '@/engine/vn/types';
import { ALL_STAGES, CHAPTERS, getNextStageId, getStageById } from '@/engine/curriculum';
import { computeDualStageSlots } from '@/components/vn/VnStage';

const VALID_EXPRESSIONS = new Set<Expression>(Object.keys(EXPRESSION_META) as Expression[]);
const VALID_ACTIONS = new Set<ActionType>([
  'none',
  'enter-left',
  'enter-right',
  'nod',
  'jump',
  'shake',
  'lean-in',
  'step-back',
]);

describe('8-Track Music Mapping & Stage Choreography', () => {
  it('defines 8 unique BGM tracks and maps every chapter 0..6 + boss properly', () => {
    const tracks = Object.keys(BGM_TRACK_TITLES) as BgmTrack[];
    expect(tracks).toEqual(['title', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'boss']);
    expect(getTrackForStage(0, false)).toBe('title');
    expect(getTrackForStage(0, true)).toBe('boss');

    for (let ch = 1; ch <= 6; ch++) {
      expect(getTrackForStage(ch, false)).toBe(`ch${ch}`);
      expect(getTrackForStage(ch, true)).toBe('boss');
    }
  });

  it('validates all 31 curriculum stages have valid expressions, actions, and Ch.0->Ch.6 progression', () => {
    expect(CHAPTERS[0]?.chapterId).toBe(0);
    expect(ALL_STAGES.length).toBe(31);
    expect(getNextStageId('0-3')).toBe('1-1');
    expect(getStageById('5-5')?.isBoss).toBe(true);
    expect(getNextStageId('5-5')).toBe('6-1');

    let actionCount = 0;

    for (const stage of ALL_STAGES) {
      for (const step of stage.steps) {
        if (step.type === 'dialogue') {
          if (step.expression) {
            expect(VALID_EXPRESSIONS.has(step.expression)).toBe(true);
          }
          if (step.action) {
            expect(VALID_ACTIONS.has(step.action)).toBe(true);
            actionCount++;
          }
        }
      }
    }

    expect(actionCount).toBeGreaterThanOrEqual(28);
  });

  it('computes dual-cast slots cleanly when explicit cast is provided', () => {
    const st01 = getStageById('0-1')!;
    const slots = computeDualStageSlots(st01.steps, 0);
    expect(slots.left?.charId).toBe('luna');
    expect(slots.right?.charId).toBe('pico');
  });
});
