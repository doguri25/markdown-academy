'use client';

import { create } from 'zustand';
import {
  fetchFirebaseInitialBundle,
  loadSavedSessionMeta,
  saveSessionMeta,
  signInFirebaseWithToken,
  signOutFirebase,
  subscribeLearnerBundle,
  syncLearnerMutation,
  type SavedSessionMeta,
} from '@/lib/sync/learnerSync';
import { loadLocalVaultBundle } from '@/lib/firebase/clientPinAuth';
import {
  computeRankLevel,
  type GuideMode,
  type LearnerBundle,
  type LearnerProfile,
  type MistakeRecord,
  type StageDraft,
  type StageProgress,
  type ThemeMode,
} from '@/lib/types/learner';

const ALL_CHAPTER_IDS = [0, 1, 2, 3, 4, 5, 6];

function stageOrderScore(stageId: string): number {
  const [ch, st] = stageId.split('-').map(Number);
  return (Number.isFinite(ch) ? ch : 0) * 100 + (Number.isFinite(st) ? st : 0);
}

let hydratePromise: Promise<void> | null = null;
let sessionGeneration = 0;

interface AuthState {
  initialized: boolean;
  sessionMeta: SavedSessionMeta | null;
  profile: LearnerProfile | null;
  progress: Record<string, StageProgress>;
  mistakes: Record<string, MistakeRecord>;
  drafts: Record<string, StageDraft>;
  unsubscribeSync: (() => void) | null;

  hydrateSession: () => Promise<void>;
  completeLogin: (payload: {
    mode: 'firebase' | 'local';
    uid: string;
    pinHash?: string;
    customToken?: string;
    sessionToken?: string;
    profile: LearnerProfile;
    progress?: Record<string, StageProgress>;
    mistakes?: Record<string, MistakeRecord>;
    drafts?: Record<string, StageDraft>;
  }) => Promise<void>;
  logout: () => void;

  updateGuideMode: (guideMode: GuideMode) => Promise<void>;
  updateTheme: (theme: ThemeMode) => Promise<void>;
  unlockAllChapters: () => Promise<void>;
  saveDraft: (stageId: string, content: string) => Promise<void>;
  recordMistake: (mistake: Omit<MistakeRecord, 'errorCount' | 'updatedAt'>) => Promise<void>;
  completeStage: (params: {
    stageId: string;
    chapterId: number;
    stars: 1 | 2 | 3;
    score: number;
    hintsUsed: number;
    solution: string;
    xpGain: number;
    nextChapterToUnlock?: number;
    nextStageId?: string;
    stageSyntaxTags?: string[];
  }) => Promise<{ leveledUp: boolean; newRankLevel: number; xpEarned: number }>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  initialized: false,
  sessionMeta: null,
  profile: null,
  progress: {},
  mistakes: {},
  drafts: {},
  unsubscribeSync: null,

  hydrateSession: async () => {
    if (get().initialized) return;
    if (hydratePromise) return hydratePromise;

    const myGeneration = sessionGeneration;
    hydratePromise = (async () => {
      try {
        const meta = loadSavedSessionMeta();
        if (!meta) {
          if (sessionGeneration === myGeneration) {
            set({ initialized: true });
          }
          return;
        }

        if (meta.mode === 'local') {
          const data = loadLocalVaultBundle(meta.uid);
          if (sessionGeneration !== myGeneration) return;
          if (!data?.profile) {
            saveSessionMeta(null);
            set({ initialized: true });
            return;
          }
          get().unsubscribeSync?.();
          const unsub = subscribeLearnerBundle(
            meta,
            (partial) => {
              if (sessionGeneration === myGeneration) {
                set((s) => ({ ...s, ...partial }));
              }
            },
            data
          );
          set({
            initialized: true,
            sessionMeta: meta,
            profile: data.profile,
            progress: data.progress,
            mistakes: data.mistakes,
            drafts: data.drafts,
            unsubscribeSync: unsub,
          });
          return;
        }

        // Firebase mode: await auth & initial document before marking initialized
        const initialBundle = await fetchFirebaseInitialBundle(meta);
        if (sessionGeneration !== myGeneration) return;

        if (!initialBundle?.profile) {
          saveSessionMeta(null);
          set({ initialized: true });
          return;
        }

        get().unsubscribeSync?.();
        const unsub = subscribeLearnerBundle(meta, (partial) => {
          if (sessionGeneration === myGeneration) {
            set((s) => ({ ...s, ...partial }));
          }
        });
        set({
          initialized: true,
          sessionMeta: meta,
          profile: initialBundle.profile,
          progress: initialBundle.progress ?? {},
          mistakes: initialBundle.mistakes ?? {},
          drafts: initialBundle.drafts ?? {},
          unsubscribeSync: unsub,
        });
      } finally {
        hydratePromise = null;
      }
    })();

    return hydratePromise;
  },

  completeLogin: async (payload) => {
    const myGeneration = ++sessionGeneration;
    hydratePromise = null;
    get().unsubscribeSync?.();

    if (payload.mode === 'firebase' && payload.customToken) {
      await signInFirebaseWithToken(payload.customToken);
    }
    if (sessionGeneration !== myGeneration) return;

    const meta: SavedSessionMeta = {
      uid: payload.uid,
      mode: payload.mode,
      pinHash: payload.pinHash,
      sessionToken: payload.sessionToken,
    };
    saveSessionMeta(meta);

    let initialProgress = payload.progress;
    let initialMistakes = payload.mistakes;
    let initialDrafts = payload.drafts;
    let resolvedProfile = payload.profile;

    // For returning Firebase logins, fetch subcollections before navigating so /map & stages have full progress immediately
    if (payload.mode === 'firebase' && !payload.progress) {
      const fbBundle = await fetchFirebaseInitialBundle(meta);
      if (sessionGeneration !== myGeneration) return;
      if (fbBundle) {
        resolvedProfile = fbBundle.profile ?? resolvedProfile;
        initialProgress = fbBundle.progress;
        initialMistakes = fbBundle.mistakes;
        initialDrafts = fbBundle.drafts;
      }
    }

    const unsub = subscribeLearnerBundle(
      meta,
      (partial) => {
        if (sessionGeneration === myGeneration) {
          set((s) => ({ ...s, ...partial }));
        }
      },
      {
        profile: resolvedProfile,
        progress: initialProgress ?? {},
        mistakes: initialMistakes ?? {},
        drafts: initialDrafts ?? {},
      }
    );

    set({
      initialized: true,
      sessionMeta: meta,
      profile: resolvedProfile,
      progress: initialProgress ?? {},
      mistakes: initialMistakes ?? {},
      drafts: initialDrafts ?? {},
      unsubscribeSync: unsub,
    });
  },

  logout: () => {
    sessionGeneration++;
    hydratePromise = null;
    const prevMeta = get().sessionMeta;
    get().unsubscribeSync?.();
    saveSessionMeta(null);
    if (prevMeta?.mode === 'firebase') {
      void signOutFirebase();
    }
    set({
      initialized: true,
      sessionMeta: null,
      profile: null,
      progress: {},
      mistakes: {},
      drafts: {},
      unsubscribeSync: null,
    });
  },

  updateGuideMode: async (guideMode) => {
    const { sessionMeta, profile } = get();
    if (!sessionMeta || !profile) return;
    set({ profile: { ...profile, guideMode } });
    void syncLearnerMutation(sessionMeta, { profile: { guideMode } });
  },

  updateTheme: async (theme) => {
    const { sessionMeta, profile } = get();
    if (!sessionMeta || !profile) return;
    set({ profile: { ...profile, theme } });
    void syncLearnerMutation(sessionMeta, { profile: { theme } });
  },

  unlockAllChapters: async () => {
    const { sessionMeta, profile } = get();
    if (!sessionMeta || !profile) return;
    const unlockedChapters = [...ALL_CHAPTER_IDS];
    set({ profile: { ...profile, unlockedChapters } });
    void syncLearnerMutation(sessionMeta, { profile: { unlockedChapters } });
  },

  saveDraft: async (stageId, content) => {
    const { sessionMeta, drafts } = get();
    if (drafts[stageId]?.content === content) return;
    const now = new Date().toISOString();
    const draft: StageDraft = { stageId, content, updatedAt: now };
    set({ drafts: { ...drafts, [stageId]: draft } });
    if (sessionMeta) {
      void syncLearnerMutation(sessionMeta, { draft });
    }
  },

  recordMistake: async (mistake) => {
    const { sessionMeta, mistakes } = get();
    const now = new Date().toISOString();
    const prev = mistakes[mistake.syntaxTag];
    const next: MistakeRecord = {
      ...mistake,
      errorCount: (prev?.errorCount ?? 0) + (mistake.resolved ? 0 : 1),
      updatedAt: now,
    };
    set({ mistakes: { ...mistakes, [mistake.syntaxTag]: next } });
    if (sessionMeta) {
      void syncLearnerMutation(sessionMeta, { mistake: next });
    }
  },

  completeStage: async ({
    stageId,
    stars,
    score,
    hintsUsed,
    solution,
    xpGain,
    nextChapterToUnlock,
    nextStageId,
    stageSyntaxTags,
  }) => {
    const { sessionMeta, profile, progress, mistakes } = get();
    if (!profile) return { leveledUp: false, newRankLevel: 1, xpEarned: 0 };

    const now = new Date().toISOString();
    const prevStage = progress[stageId];
    const isFirstClear = prevStage?.status !== 'completed';
    const earnedXp = isFirstClear ? xpGain : Math.round(xpGain * 0.25);

    const newXp = profile.xp + earnedXp;
    const oldRank = profile.rankLevel;
    const newRankLevel = computeRankLevel(newXp);
    const unlockedSet = new Set(profile.unlockedChapters);
    if (typeof nextChapterToUnlock === 'number') {
      unlockedSet.add(nextChapterToUnlock);
    }

    const candidateLastStage = nextStageId ?? stageId;
    const nextLastStageId =
      stageOrderScore(candidateLastStage) >= stageOrderScore(profile.lastStageId)
        ? candidateLastStage
        : profile.lastStageId;

    const updatedStage: StageProgress = {
      stageId,
      status: 'completed',
      stars: Math.max(prevStage?.stars ?? 0, stars) as 0 | 1 | 2 | 3,
      bestScore: Math.max(prevStage?.bestScore ?? 0, score),
      attempts: (prevStage?.attempts ?? 0) + 1,
      hintsUsed: Math.min(prevStage?.hintsUsed ?? hintsUsed, hintsUsed),
      bestSolution:
        stars >= (prevStage?.stars ?? 0) ? solution : prevStage?.bestSolution ?? solution,
      completedAt: prevStage?.completedAt ?? now,
      updatedAt: now,
    };

    // Mark any prior unresolved mistakes for this stage's syntax tags as resolved
    const resolvedMistakeTags: string[] = [];
    let nextMistakes = mistakes;
    if (stageSyntaxTags && stageSyntaxTags.length > 0) {
      let mutated = false;
      const updatedMap = { ...mistakes };
      for (const tag of stageSyntaxTags) {
        const prevM = updatedMap[tag];
        if (prevM && !prevM.resolved) {
          updatedMap[tag] = { ...prevM, resolved: true, updatedAt: now };
          resolvedMistakeTags.push(tag);
          mutated = true;
        }
      }
      if (mutated) {
        nextMistakes = updatedMap;
      }
    }

    const profilePatch: Partial<LearnerProfile> = {
      xp: newXp,
      rankLevel: newRankLevel,
      unlockedChapters: Array.from(unlockedSet).sort((a, b) => a - b),
      lastStageId: nextLastStageId,
    };

    // Optimistic immediate UI update — background network sync avoids stalling Clear modal/SFX
    set({
      profile: { ...profile, ...profilePatch, updatedAt: now },
      progress: { ...progress, [stageId]: updatedStage },
      mistakes: nextMistakes,
    });

    if (sessionMeta) {
      void syncLearnerMutation(sessionMeta, {
        profile: profilePatch,
        progress: updatedStage,
        resolvedMistakeTags: resolvedMistakeTags.length > 0 ? resolvedMistakeTags : undefined,
      });
    }

    return {
      leveledUp: newRankLevel > oldRank,
      newRankLevel,
      xpEarned: earnedXp,
    };
  },
}));
