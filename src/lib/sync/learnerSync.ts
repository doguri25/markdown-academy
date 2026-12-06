'use client';

import {
  computeRankLevel,
  type LearnerBundle,
  type LearnerProfile,
  type MistakeRecord,
  type StageDraft,
  type StageProgress,
} from '@/lib/types/learner';
import { loadLocalVaultBundle, saveLocalVaultMutation } from '@/lib/firebase/clientPinAuth';

const SESSION_KEY = 'script_guild_session_v1';
const TAB_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab-${Math.random().toString(36).slice(2)}`;

export interface SavedSessionMeta {
  uid: string;
  mode: 'firebase' | 'local';
  pinHash?: string;
  sessionToken?: string;
}

function isFirebaseConfiguredEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  );
}

export function loadSavedSessionMeta(): SavedSessionMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SavedSessionMeta) : null;
  } catch {
    return null;
  }
}

export function saveSessionMeta(meta: SavedSessionMeta | null): void {
  if (typeof window === 'undefined') return;
  if (!meta) {
    window.localStorage.removeItem(SESSION_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(meta));
}

export async function signInFirebaseWithToken(customToken: string): Promise<void> {
  if (!isFirebaseConfiguredEnv()) return;
  const [{ signInWithCustomToken }, { getClientAuth, isFirebaseClientConfigured }] =
    await Promise.all([import('firebase/auth'), import('@/lib/firebase/client')]);
  if (!isFirebaseClientConfigured()) return;
  const auth = getClientAuth();
  await signInWithCustomToken(auth, customToken);
}

export async function signOutFirebase(): Promise<void> {
  if (!isFirebaseConfiguredEnv()) return;
  try {
    const [{ signOut }, { getClientAuth, isFirebaseClientConfigured }] = await Promise.all([
      import('firebase/auth'),
      import('@/lib/firebase/client'),
    ]);
    if (!isFirebaseClientConfigured()) return;
    await signOut(getClientAuth());
  } catch {
    // Ignore sign-out errors
  }
}

export async function fetchFirebaseInitialBundle(
  meta: SavedSessionMeta
): Promise<Partial<LearnerBundle> | null> {
  if (meta.mode !== 'firebase' || !isFirebaseConfiguredEnv()) return null;
  try {
    const [
      { onAuthStateChanged },
      { collection, doc, getDoc, getDocs },
      { getClientAuth, getClientDb, isFirebaseClientConfigured },
    ] = await Promise.all([
      import('firebase/auth'),
      import('firebase/firestore'),
      import('@/lib/firebase/client'),
    ]);
    if (!isFirebaseClientConfigured()) return null;

    const auth = getClientAuth();
    const currentUser = await new Promise<unknown>((resolve) => {
      const unsub = onAuthStateChanged(
        auth,
        (user) => {
          unsub();
          resolve(user);
        },
        () => {
          unsub();
          resolve(null);
        }
      );
    });
    if (!currentUser) return null;

    const db = getClientDb();
    const [profileSnap, progSnap, mistakeSnap, draftSnap] = await Promise.all([
      getDoc(doc(db, 'learners', meta.uid)),
      getDocs(collection(db, 'learners', meta.uid, 'progress')),
      getDocs(collection(db, 'learners', meta.uid, 'mistakes')),
      getDocs(collection(db, 'learners', meta.uid, 'drafts')),
    ]);

    if (!profileSnap.exists()) return null;

    const progress: Record<string, StageProgress> = {};
    progSnap.forEach((d) => {
      progress[d.id] = d.data() as StageProgress;
    });
    const mistakes: Record<string, MistakeRecord> = {};
    mistakeSnap.forEach((d) => {
      mistakes[d.id] = d.data() as MistakeRecord;
    });
    const drafts: Record<string, StageDraft> = {};
    draftSnap.forEach((d) => {
      drafts[d.id] = d.data() as StageDraft;
    });

    return {
      profile: profileSnap.data() as LearnerProfile,
      progress,
      mistakes,
      drafts,
    };
  } catch {
    return null;
  }
}

export function subscribeLearnerBundle(
  meta: SavedSessionMeta,
  onUpdate: (bundle: Partial<LearnerBundle>) => void,
  initialBundle?: Partial<LearnerBundle>
): () => void {
  let disposed = false;

  if (meta.mode === 'firebase' && isFirebaseConfiguredEnv()) {
    const unsubs: Array<() => void> = [];

    void Promise.all([
      import('firebase/firestore'),
      import('@/lib/firebase/client'),
    ]).then(([{ collection, doc, onSnapshot }, { getClientDb, isFirebaseClientConfigured }]) => {
      if (disposed || !isFirebaseClientConfigured()) return;
      const db = getClientDb();

      unsubs.push(
        onSnapshot(
          doc(db, 'learners', meta.uid),
          (snap) => {
            if (!disposed && snap.exists()) {
              onUpdate({ profile: snap.data() as LearnerProfile });
            }
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'learners', meta.uid, 'progress'),
          (snap) => {
            if (disposed) return;
            const progress: Record<string, StageProgress> = {};
            snap.forEach((d) => {
              progress[d.id] = d.data() as StageProgress;
            });
            onUpdate({ progress });
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'learners', meta.uid, 'mistakes'),
          (snap) => {
            if (disposed) return;
            const mistakes: Record<string, MistakeRecord> = {};
            snap.forEach((d) => {
              mistakes[d.id] = d.data() as MistakeRecord;
            });
            onUpdate({ mistakes });
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'learners', meta.uid, 'drafts'),
          (snap) => {
            if (disposed) return;
            const drafts: Record<string, StageDraft> = {};
            snap.forEach((d) => {
              drafts[d.id] = d.data() as StageDraft;
            });
            onUpdate({ drafts });
          },
          () => {}
        )
      );
    });

    return () => {
      disposed = true;
      unsubs.forEach((u) => u());
    };
  }

  // Local mode: BroadcastChannel + visibility focus refresh reading from localStorage vault
  let channel: BroadcastChannel | null = null;
  let lastSnapshotJson = initialBundle
    ? JSON.stringify({
        profile: initialBundle.profile,
        progress: initialBundle.progress,
        mistakes: initialBundle.mistakes,
        drafts: initialBundle.drafts,
      })
    : '';

  function refreshLocal() {
    if (disposed) return;
    const data = loadLocalVaultBundle(meta.uid);
    if (!data) return;

    const payload: Partial<LearnerBundle> = {
      profile: data.profile,
      progress: data.progress,
      mistakes: data.mistakes,
      drafts: data.drafts,
    };
    const nextJson = JSON.stringify(payload);
    if (nextJson === lastSnapshotJson) return;
    lastSnapshotJson = nextJson;
    onUpdate(payload);
  }

  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(`script-guild-${meta.uid}`);
    channel.onmessage = (event: MessageEvent<{ senderId?: string }>) => {
      // Prevent same-tab self-echo triggered by notifyLocalBroadcast
      if (event.data?.senderId === TAB_ID) return;
      refreshLocal();
    };
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible') {
      refreshLocal();
    }
  };
  document.addEventListener('visibilitychange', onVisible);

  return () => {
    disposed = true;
    channel?.close();
    document.removeEventListener('visibilitychange', onVisible);
  };
}

function notifyLocalBroadcast(uid: string) {
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(`script-guild-${uid}`);
    ch.postMessage({ senderId: TAB_ID, updatedAt: Date.now() });
    ch.close();
  }
}

export async function syncLearnerMutation(
  meta: SavedSessionMeta,
  payload: {
    profile?: Partial<LearnerProfile>;
    progress?: StageProgress;
    mistake?: MistakeRecord;
    resolvedMistakeTags?: string[];
    draft?: StageDraft;
  }
): Promise<boolean> {
  const now = new Date().toISOString();

  if (meta.mode === 'firebase' && isFirebaseConfiguredEnv()) {
    try {
      const [{ doc, setDoc, updateDoc }, { getClientDb, isFirebaseClientConfigured }] =
        await Promise.all([import('firebase/firestore'), import('@/lib/firebase/client')]);
      if (!isFirebaseClientConfigured()) return false;

      const db = getClientDb();
      const tasks: Promise<unknown>[] = [];

      if (payload.profile) {
        const patch = { ...payload.profile, updatedAt: now };
        if (typeof patch.xp === 'number') {
          patch.rankLevel = computeRankLevel(patch.xp);
        }
        tasks.push(updateDoc(doc(db, 'learners', meta.uid), patch));

        if (meta.pinHash) {
          const summaryPatch: Record<string, unknown> = {
            uid: meta.uid,
            updatedAt: now,
          };
          if (patch.nickname !== undefined) summaryPatch.nickname = patch.nickname;
          if (patch.avatarId !== undefined) summaryPatch.avatarId = patch.avatarId;
          if (patch.rankLevel !== undefined) summaryPatch.rankLevel = patch.rankLevel;
          if (patch.lastStageId !== undefined) summaryPatch.lastStageId = patch.lastStageId;
          if (Object.keys(summaryPatch).length > 2) {
            tasks.push(
              setDoc(doc(db, 'pinSummaries', meta.pinHash), summaryPatch, { merge: true }).catch(
                () => {}
              )
            );
          }
        }
      }
      if (payload.progress) {
        tasks.push(
          setDoc(doc(db, 'learners', meta.uid, 'progress', payload.progress.stageId), {
            ...payload.progress,
            updatedAt: now,
          })
        );
      }
      if (payload.mistake) {
        tasks.push(
          setDoc(doc(db, 'learners', meta.uid, 'mistakes', payload.mistake.syntaxTag), {
            ...payload.mistake,
            updatedAt: now,
          })
        );
      }
      if (payload.resolvedMistakeTags?.length) {
        for (const tag of payload.resolvedMistakeTags) {
          tasks.push(
            updateDoc(doc(db, 'learners', meta.uid, 'mistakes', tag), {
              resolved: true,
              updatedAt: now,
            }).catch(() => {})
          );
        }
      }
      if (payload.draft) {
        tasks.push(
          setDoc(doc(db, 'learners', meta.uid, 'drafts', payload.draft.stageId), {
            ...payload.draft,
            updatedAt: now,
          })
        );
      }

      await Promise.all(tasks);
      return true;
    } catch {
      return false;
    }
  }

  try {
    saveLocalVaultMutation(meta.uid, payload);
    notifyLocalBroadcast(meta.uid);
    return true;
  } catch {
    return false;
  }
}
