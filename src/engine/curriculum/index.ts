import { CHAPTER_0_STAGES } from '@/engine/curriculum/chapter0Tutorial';
import { CHAPTERS_1_TO_2 } from '@/engine/curriculum/chapters1to2';
import { CHAPTERS_3_TO_4 } from '@/engine/curriculum/chapters3to4';
import { CHAPTERS_5_TO_6 } from '@/engine/curriculum/chapters5to6';
import { CHAPTERS } from '@/engine/curriculum/metadata';
import type { ChapterMeta, StageScript } from '@/engine/vn/types';

export { CHAPTERS, TOTAL_STAGE_COUNT, STAGE_SUMMARIES } from '@/engine/curriculum/metadata';

export const ALL_STAGES: StageScript[] = [
  ...CHAPTER_0_STAGES,
  ...CHAPTERS_1_TO_2,
  ...CHAPTERS_3_TO_4,
  ...CHAPTERS_5_TO_6,
];

const STAGE_MAP = new Map<string, StageScript>(ALL_STAGES.map((s) => [s.stageId, s]));

export function getStageById(stageId: string): StageScript | undefined {
  return STAGE_MAP.get(stageId);
}

export function getNextStageId(stageId: string): string | undefined {
  const idx = ALL_STAGES.findIndex((s) => s.stageId === stageId);
  if (idx === -1 || idx + 1 >= ALL_STAGES.length) return undefined;
  return ALL_STAGES[idx + 1]?.stageId;
}

export function getChapterMeta(chapterId: number): ChapterMeta | undefined {
  return CHAPTERS.find((c) => c.chapterId === chapterId);
}
