export type AvatarId = 'owl' | 'cat' | 'fox' | 'dragon';
export type GuideMode = 'friendly' | 'fast';
export type ThemeMode = 'light' | 'dark';
export type RankLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface LearnerProfile {
  nickname: string;
  avatarId: AvatarId;
  guideMode: GuideMode;
  theme: ThemeMode;
  xp: number;
  rankLevel: RankLevel;
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  lastStageId: string;
  unlockedChapters: number[];
  createdAt: string;
  updatedAt: string;
}

export interface StageProgress {
  stageId: string;
  status: 'in_progress' | 'completed';
  stars: 0 | 1 | 2 | 3;
  bestScore: number;
  attempts: number;
  hintsUsed: number;
  bestSolution?: string;
  completedAt?: string;
  updatedAt: string;
}

export interface MistakeRecord {
  syntaxTag: string;
  chapterId: number;
  errorCount: number;
  lastWrongInput: string;
  lastFeedback: string;
  resolved: boolean;
  updatedAt: string;
}

export interface StageDraft {
  stageId: string;
  content: string;
  updatedAt: string;
}

export interface LearnerBundle {
  uid: string;
  mode: 'firebase' | 'local';
  profile: LearnerProfile;
  progress: Record<string, StageProgress>;
  mistakes: Record<string, MistakeRecord>;
  drafts: Record<string, StageDraft>;
}

export const RANK_INFO: Record<RankLevel, { title: string; minXp: number; badge: string }> = {
  1: { title: '수습 기록관', minXp: 0, badge: 'I' },
  2: { title: '정식 서기관', minXp: 300, badge: 'II' },
  3: { title: '편찬관', minXp: 800, badge: 'III' },
  4: { title: '수석 문서술사', minXp: 1500, badge: 'IV' },
  5: { title: '길드 아키텍트', minXp: 2300, badge: 'V' },
  6: { title: '그랜드 아키텍트', minXp: 3200, badge: 'VI' },
};

export function computeRankLevel(xp: number): RankLevel {
  if (xp >= 3200) return 6;
  if (xp >= 2300) return 5;
  if (xp >= 1500) return 4;
  if (xp >= 800) return 3;
  if (xp >= 300) return 2;
  return 1;
}

export function getTodayIsoDate(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getDayDiff(prevIso: string, todayIso: string): number {
  const prevMs = Date.parse(`${prevIso}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (!Number.isFinite(prevMs) || !Number.isFinite(todayMs)) return 0;
  return Math.round((todayMs - prevMs) / 86_400_000);
}

export function createDefaultProfile(
  nickname?: string,
  avatarId: AvatarId = 'fox',
  guideMode: GuideMode = 'friendly'
): LearnerProfile {
  const now = new Date().toISOString();
  const cleanNick = (nickname ?? '').trim().slice(0, 16) || '수습 기록관';
  return {
    nickname: cleanNick,
    avatarId,
    guideMode,
    theme: 'dark',
    xp: 0,
    rankLevel: 1,
    streakDays: 1,
    lastActiveDate: getTodayIsoDate(),
    lastStageId: '0-1',
    unlockedChapters: [0, 1],
    createdAt: now,
    updatedAt: now,
  };
}
