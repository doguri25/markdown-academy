import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BGM_TRACK_TITLES, getTrackForStage, type BgmTrack } from '@/engine/vn/soundManager';
import {
  ALL_ACTIONS,
  CHARACTERS,
  EXPRESSION_META,
  getCharacterPortrait,
  type ActionType,
  type CharacterId,
  type Expression,
} from '@/engine/vn/types';
import { ALL_STAGES, CHAPTERS, getNextStageId, getStageById } from '@/engine/curriculum';
import { computeDualStageSlots } from '@/components/vn/VnStage';

const VALID_EXPRESSIONS = new Set<Expression>(Object.keys(EXPRESSION_META) as Expression[]);
const VALID_ACTIONS = new Set<ActionType>(ALL_ACTIONS);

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

  it('validates all 31 curriculum stages have valid expressions, actions, and listener reactions', () => {
    expect(VALID_EXPRESSIONS.size).toBe(14);
    expect(VALID_ACTIONS.size).toBe(21);
    expect(CHAPTERS[0]?.chapterId).toBe(0);
    expect(ALL_STAGES.length).toBe(31);
    expect(getNextStageId('0-3')).toBe('1-1');
    expect(getStageById('5-5')?.isBoss).toBe(true);
    expect(getNextStageId('5-5')).toBe('6-1');

    let actionCount = 0;
    let listenerReactionCount = 0;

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
          if (step.listenerExpression) {
            expect(VALID_EXPRESSIONS.has(step.listenerExpression)).toBe(true);
          }
          if (step.listenerAction) {
            expect(VALID_ACTIONS.has(step.listenerAction)).toBe(true);
            if (step.listenerAction !== 'none') listenerReactionCount++;
          }
        } else if (step.type === 'choice') {
          for (const opt of step.options) {
            expect(VALID_EXPRESSIONS.has(opt.reactionExpression)).toBe(true);
            if (opt.reactionAction) {
              expect(VALID_ACTIONS.has(opt.reactionAction)).toBe(true);
              actionCount++;
            }
            if (opt.listenerExpression) {
              expect(VALID_EXPRESSIONS.has(opt.listenerExpression)).toBe(true);
            }
            if (opt.listenerAction) {
              expect(VALID_ACTIONS.has(opt.listenerAction)).toBe(true);
              if (opt.listenerAction !== 'none') listenerReactionCount++;
            }
          }
        }
      }
    }

    expect(actionCount).toBeGreaterThanOrEqual(55);
    expect(listenerReactionCount).toBeGreaterThanOrEqual(25);
  });

  it('computes dual-cast slots cleanly and applies listener reactions with next-step reset', () => {
    const st01 = getStageById('0-1')!;
    const slots0 = computeDualStageSlots(st01.steps, 0);
    expect(slots0.left?.charId).toBe('luna');
    expect(slots0.left?.action).toBe('bow');
    expect(slots0.right?.charId).toBe('pico');
    expect(slots0.right?.expression).toBe('excited');
    expect(slots0.right?.action).toBe('wave');

    // Choice step (index 3) resets non-speaking listener action back to 'none'
    const slotsChoice = computeDualStageSlots(st01.steps, 3);
    expect(slotsChoice.left?.charId).toBe('luna');
    expect(slotsChoice.right?.charId).toBe('pico');
    expect(slotsChoice.right?.action).toBe('none');
    expect(slotsChoice.right?.expression).toBe('curious');
  });

  it('maps every character expression to an existing .webp file and removes fierce sera-happy', () => {
    const publicDir = path.join(process.cwd(), 'public');
    expect(fs.existsSync(path.join(publicDir, 'assets/chars/sera-happy.webp'))).toBe(false);

    const distinctByChar: Record<string, Set<string>> = {};
    for (const charId of ['luna', 'kain', 'pico', 'sera'] as CharacterId[]) {
      const files = new Set<string>();
      for (const exp of VALID_EXPRESSIONS) {
        const portraitPath = getCharacterPortrait(charId, exp);
        expect(portraitPath, `Missing portrait for ${charId}:${exp}`).toBeTruthy();
        expect(portraitPath).toMatch(/\.webp$/);
        const rel = portraitPath!.replace(/^\/+/, '');
        expect(
          fs.existsSync(path.join(publicDir, rel)),
          `Missing file on disk: public/${rel}`
        ).toBe(true);
        files.add(rel);
      }
      distinctByChar[charId] = files;
    }

    expect(distinctByChar.luna!.size).toBe(5);
    expect(distinctByChar.kain!.size).toBe(5);
    expect(distinctByChar.pico!.size).toBe(4);
    expect(distinctByChar.sera!.has('assets/chars/sera-default.webp')).toBe(true);
    expect(CHARACTERS.sera.image).toContain('sera-default.webp');
  });
});
