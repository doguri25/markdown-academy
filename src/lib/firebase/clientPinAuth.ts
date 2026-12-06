import {
  createDefaultProfile,
  getDayDiff,
  getTodayIsoDate,
  RANK_INFO,
  computeRankLevel,
  type AvatarId,
  type GuideMode,
  type LearnerBundle,
  type LearnerProfile,
  type MistakeRecord,
  type StageDraft,
  type StageProgress,
} from '@/lib/types/learner';
import { isFirebaseClientConfigured } from '@/lib/firebase/client';

export interface PinCheckSummary {
  nickname: string;
  avatarId: AvatarId;
  rankLevel: keyof typeof RANK_INFO;
  lastStageId: string;
}

export interface PinAuthSuccess {
  ok: true;
  mode: 'firebase' | 'local';
  uid: string;
  pinHash: string;
  profile: LearnerProfile;
  progress?: Record<string, StageProgress>;
  mistakes?: Record<string, MistakeRecord>;
  drafts?: Record<string, StageDraft>;
}

export interface PinAuthFailure {
  ok: false;
  code: 'INVALID_PIN' | 'ALREADY_EXISTS' | 'NOT_FOUND' | 'AUTH_NOT_ENABLED' | 'NETWORK_ERROR';
}

const LOCAL_VAULT_KEY = 'script_guild_local_vault_v1';

const TRIVIAL_PINS = new Set([
  '0000',
  '1111',
  '2222',
  '3333',
  '4444',
  '5555',
  '6666',
  '7777',
  '8888',
  '9999',
  '1234',
  '2345',
  '3456',
  '4567',
  '5678',
  '6789',
  '9876',
  '8765',
  '7654',
  '6543',
  '5432',
  '4321',
  '3210',
  '0123',
]);

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, '0');
  }
  return out;
}

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

export function isValidFourDigitPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

/**
 * Derives deterministic public-safe pinHash + Firebase Auth email/password from a 4-digit PIN.
 * Neither the raw PIN nor sequential PIN info is leaked in the hash.
 */
export async function deriveClientPinIdentity(pin: string): Promise<{
  pinHash: string;
  email: string;
  password: string;
}> {
  const [pinFull, pwdFull] = await Promise.all([
    sha256Hex(`script-guild:pin-v1:${pin}`),
    sha256Hex(`script-guild:pwd-v1:${pin}`),
  ]);
  const pinHash = pinFull.slice(0, 32);
  return {
    pinHash,
    email: `pin-${pinHash}@script-guild.app`,
    password: `SG#${pwdFull.slice(0, 28)}`,
  };
}

// ---- Local Vault Fallback (only when NEXT_PUBLIC_FIREBASE_* is not configured) ----

type LocalVaultMap = Record<string, LearnerBundle>;

function readLocalVault(): LocalVaultMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_VAULT_KEY);
    return raw ? (JSON.parse(raw) as LocalVaultMap) : {};
  } catch {
    return {};
  }
}

function writeLocalVault(vault: LocalVaultMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_VAULT_KEY, JSON.stringify(vault));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalVaultBundle(uid: string): LearnerBundle | null {
  const vault = readLocalVault();
  return vault[uid] ?? null;
}

export function saveLocalVaultMutation(
  uid: string,
  payload: {
    profile?: Partial<LearnerProfile>;
    progress?: StageProgress;
    mistake?: MistakeRecord;
    resolvedMistakeTags?: string[];
    draft?: StageDraft;
  }
): void {
  const vault = readLocalVault();
  const existing = vault[uid];
  if (!existing) return;

  const now = new Date().toISOString();
  const nextProfile: LearnerProfile = payload.profile
    ? {
        ...existing.profile,
        ...payload.profile,
        rankLevel:
          typeof payload.profile.xp === 'number'
            ? computeRankLevel(payload.profile.xp)
            : existing.profile.rankLevel,
        updatedAt: now,
      }
    : existing.profile;

  const nextProgress = payload.progress
    ? { ...existing.progress, [payload.progress.stageId]: { ...payload.progress, updatedAt: now } }
    : existing.progress;

  let nextMistakes = existing.mistakes;
  if (payload.mistake) {
    nextMistakes = {
      ...nextMistakes,
      [payload.mistake.syntaxTag]: { ...payload.mistake, updatedAt: now },
    };
  }
  if (payload.resolvedMistakeTags?.length) {
    const updated = { ...nextMistakes };
    for (const tag of payload.resolvedMistakeTags) {
      if (updated[tag]) {
        updated[tag] = { ...updated[tag]!, resolved: true, updatedAt: now };
      }
    }
    nextMistakes = updated;
  }

  const nextDrafts = payload.draft
    ? { ...existing.drafts, [payload.draft.stageId]: { ...payload.draft, updatedAt: now } }
    : existing.drafts;

  vault[uid] = {
    ...existing,
    profile: nextProfile,
    progress: nextProgress,
    mistakes: nextMistakes,
    drafts: nextDrafts,
  };
  writeLocalVault(vault);
}

function buildSummaryPayload(uid: string, profile: LearnerProfile) {
  return {
    uid,
    nickname: profile.nickname,
    avatarId: profile.avatarId,
    rankLevel: profile.rankLevel,
    lastStageId: profile.lastStageId,
    updatedAt: new Date().toISOString(),
  };
}

function applyDailyStreak(profile: LearnerProfile): { profile: LearnerProfile; changed: boolean } {
  const today = getTodayIsoDate();
  if (profile.lastActiveDate === today) {
    return { profile, changed: false };
  }
  const diff = getDayDiff(profile.lastActiveDate, today);
  const streakDays = diff === 1 ? profile.streakDays + 1 : 1;
  return {
    profile: {
      ...profile,
      streakDays,
      lastActiveDate: today,
      updatedAt: new Date().toISOString(),
    },
    changed: true,
  };
}

// ---- Public Auth & Check APIs ----

export async function checkPinClient(pin: string): Promise<{
  ok: boolean;
  exists?: boolean;
  summary?: PinCheckSummary;
}> {
  if (!isValidFourDigitPin(pin)) return { ok: false };
  const { pinHash } = await deriveClientPinIdentity(pin);

  if (isFirebaseClientConfigured()) {
    try {
      const [{ doc, getDoc }, { getClientDb }] = await Promise.all([
        import('firebase/firestore'),
        import('@/lib/firebase/client'),
      ]);
      const db = getClientDb();
      const snap = await getDoc(doc(db, 'pinSummaries', pinHash));
      if (!snap.exists()) return { ok: true, exists: false };
      const d = snap.data() as Partial<PinCheckSummary>;
      return {
        ok: true,
        exists: true,
        summary: {
          nickname: d.nickname ?? '수습 기록관',
          avatarId: (d.avatarId as AvatarId) ?? 'fox',
          rankLevel: (d.rankLevel as keyof typeof RANK_INFO) ?? 1,
          lastStageId: d.lastStageId ?? '0-1',
        },
      };
    } catch {
      return { ok: false };
    }
  }

  const vault = readLocalVault();
  const record = vault[pinHash];
  if (!record) return { ok: true, exists: false };
  return {
    ok: true,
    exists: true,
    summary: {
      nickname: record.profile.nickname,
      avatarId: record.profile.avatarId,
      rankLevel: record.profile.rankLevel,
      lastStageId: record.profile.lastStageId,
    },
  };
}

export async function createPinAccountClient(params: {
  pin: string;
  nickname?: string;
  avatarId: AvatarId;
  guideMode: GuideMode;
}): Promise<PinAuthSuccess | PinAuthFailure> {
  if (!isValidFourDigitPin(params.pin)) {
    return { ok: false, code: 'INVALID_PIN' };
  }

  const { pinHash, email, password } = await deriveClientPinIdentity(params.pin);
  const profile = createDefaultProfile(params.nickname, params.avatarId, params.guideMode);

  if (isFirebaseClientConfigured()) {
    try {
      const [
        { createUserWithEmailAndPassword },
        { doc, setDoc },
        { getClientAuth, getClientDb },
      ] = await Promise.all([
        import('firebase/auth'),
        import('firebase/firestore'),
        import('@/lib/firebase/client'),
      ]);

      const auth = getClientAuth();
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const uid = cred.user.uid;
      const db = getClientDb();

      await Promise.all([
        setDoc(doc(db, 'learners', uid), profile),
        setDoc(doc(db, 'pinSummaries', pinHash), buildSummaryPayload(uid, profile)),
      ]);

      return {
        ok: true,
        mode: 'firebase',
        uid,
        pinHash,
        profile,
        progress: {},
        mistakes: {},
        drafts: {},
      };
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-in-use') {
        return { ok: false, code: 'ALREADY_EXISTS' };
      }
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        return { ok: false, code: 'AUTH_NOT_ENABLED' };
      }
      return { ok: false, code: 'NETWORK_ERROR' };
    }
  }

  const vault = readLocalVault();
  if (vault[pinHash]) {
    return { ok: false, code: 'ALREADY_EXISTS' };
  }
  vault[pinHash] = {
    uid: pinHash,
    mode: 'local',
    profile,
    progress: {},
    mistakes: {},
    drafts: {},
  };
  writeLocalVault(vault);
  return {
    ok: true,
    mode: 'local',
    uid: pinHash,
    pinHash,
    profile,
    progress: {},
    mistakes: {},
    drafts: {},
  };
}

export async function loginPinAccountClient(pin: string): Promise<PinAuthSuccess | PinAuthFailure> {
  if (!isValidFourDigitPin(pin)) {
    return { ok: false, code: 'INVALID_PIN' };
  }
  const { pinHash, email, password } = await deriveClientPinIdentity(pin);

  if (isFirebaseClientConfigured()) {
    try {
      const [
        { signInWithEmailAndPassword },
        { doc, getDoc, setDoc },
        { getClientAuth, getClientDb },
      ] = await Promise.all([
        import('firebase/auth'),
        import('firebase/firestore'),
        import('@/lib/firebase/client'),
      ]);

      const auth = getClientAuth();
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const uid = cred.user.uid;
      const db = getClientDb();

      const snap = await getDoc(doc(db, 'learners', uid));
      let resolvedProfile: LearnerProfile;
      if (!snap.exists()) {
        resolvedProfile = createDefaultProfile();
        await Promise.all([
          setDoc(doc(db, 'learners', uid), resolvedProfile),
          setDoc(doc(db, 'pinSummaries', pinHash), buildSummaryPayload(uid, resolvedProfile)),
        ]);
      } else {
        const current = snap.data() as LearnerProfile;
        const streak = applyDailyStreak(current);
        resolvedProfile = streak.profile;
        if (streak.changed) {
          await Promise.all([
            setDoc(doc(db, 'learners', uid), resolvedProfile),
            setDoc(
              doc(db, 'pinSummaries', pinHash),
              buildSummaryPayload(uid, resolvedProfile),
              { merge: true }
            ),
          ]);
        }
      }

      return {
        ok: true,
        mode: 'firebase',
        uid,
        pinHash,
        profile: resolvedProfile,
      };
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password'
      ) {
        return { ok: false, code: 'NOT_FOUND' };
      }
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        return { ok: false, code: 'AUTH_NOT_ENABLED' };
      }
      return { ok: false, code: 'NETWORK_ERROR' };
    }
  }

  const vault = readLocalVault();
  const record = vault[pinHash];
  if (!record) {
    return { ok: false, code: 'NOT_FOUND' };
  }
  const streak = applyDailyStreak(record.profile);
  if (streak.changed) {
    vault[pinHash] = { ...record, profile: streak.profile };
    writeLocalVault(vault);
  }
  return {
    ok: true,
    mode: 'local',
    uid: pinHash,
    pinHash,
    profile: streak.profile,
    progress: record.progress,
    mistakes: record.mistakes,
    drafts: record.drafts,
  };
}

export async function suggestFreePinsClient(): Promise<{
  ok: boolean;
  suggestions?: string[];
}> {
  const candidates: string[] = [];
  const seen = new Set<string>();
  const bytes = new Uint32Array(24);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 10000);
    }
  }

  for (let i = 0; i < bytes.length && candidates.length < 12; i++) {
    const code = String(bytes[i]! % 10000).padStart(4, '0');
    if (TRIVIAL_PINS.has(code) || seen.has(code)) continue;
    seen.add(code);
    candidates.push(code);
  }

  const identities = await Promise.all(
    candidates.map(async (pin) => ({
      pin,
      pinHash: (await deriveClientPinIdentity(pin)).pinHash,
    }))
  );

  if (isFirebaseClientConfigured()) {
    try {
      const [{ doc, getDoc }, { getClientDb }] = await Promise.all([
        import('firebase/firestore'),
        import('@/lib/firebase/client'),
      ]);
      const db = getClientDb();
      const snaps = await Promise.all(
        identities.map((it) => getDoc(doc(db, 'pinSummaries', it.pinHash)))
      );
      const free = identities
        .filter((_, idx) => !snaps[idx]?.exists())
        .slice(0, 3)
        .map((it) => it.pin);
      return { ok: true, suggestions: free };
    } catch {
      return { ok: false };
    }
  }

  const vault = readLocalVault();
  const free = identities
    .filter((it) => !vault[it.pinHash])
    .slice(0, 3)
    .map((it) => it.pin);
  return { ok: true, suggestions: free };
}
