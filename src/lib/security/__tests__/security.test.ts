import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  deriveUidFromPin,
  isValidPin,
  signSessionToken,
  verifySessionToken,
} from '@/lib/security/pinHash';
import { checkRateLimit, resetMemoryRateLimiterForTests } from '@/lib/security/rateLimit';
import {
  createLocalLearnerIfAbsent,
  getLocalLearner,
  resetLocalStoreCacheForTests,
} from '@/lib/server/localStore';
import { deriveClientPinIdentity, isValidFourDigitPin } from '@/lib/firebase/clientPinAuth';
import type { StoredLearnerRecord } from '@/lib/server/localStore';

describe('4-Digit PIN Security & Rate Limiting', () => {
  beforeEach(() => {
    resetMemoryRateLimiterForTests();
  });

  it('validates 4-digit PINs strictly', () => {
    expect(isValidPin('0000')).toBe(true);
    expect(isValidPin('4821')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12345')).toBe(false);
    expect(isValidPin('abcd')).toBe(false);
  });

  it('derives deterministic 32-char HMAC UIDs without exposing raw PIN', () => {
    const uid1 = deriveUidFromPin('4821');
    const uid2 = deriveUidFromPin('4821');
    const uid3 = deriveUidFromPin('4822');

    expect(uid1).toBe(uid2);
    expect(uid1).not.toBe(uid3);
    expect(uid1).toHaveLength(32);
    expect(uid1).not.toContain('4821');
  });

  it('signs and verifies session tokens', () => {
    const token = signSessionToken('abc123uid');
    expect(verifySessionToken(token)).toBe('abc123uid');
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
  });

  it('enforces sliding window rate limits per IP key', async () => {
    for (let i = 0; i < 5; i++) {
      const r = await checkRateLimit('test-ip', 5);
      expect(r.allowed).toBe(true);
    }
    const blocked = await checkRateLimit('test-ip', 5);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('derives deterministic 32-char client PIN identities without exposing raw PIN', async () => {
    expect(isValidFourDigitPin('4821')).toBe(true);
    expect(isValidFourDigitPin('12a4')).toBe(false);

    const a1 = await deriveClientPinIdentity('4821');
    const a2 = await deriveClientPinIdentity('4821');
    const b1 = await deriveClientPinIdentity('4822');

    expect(a1).toEqual(a2);
    expect(a1.pinHash).not.toBe(b1.pinHash);
    expect(a1.pinHash).toHaveLength(32);
    expect(a1.email).toMatch(/^pin-[0-9a-f]{32}@script-guild\.app$/);
    expect(a1.email).not.toContain('4821');
    expect(a1.password).not.toContain('4821');
  });

  describe('localStore concurrency', () => {
    const dataDir = path.join(process.cwd(), '.data');

    afterEach(async () => {
      resetLocalStoreCacheForTests();
      await fs.rm(dataDir, { recursive: true, force: true });
    });

    it('serializes concurrent createLocalLearnerIfAbsent calls so only one wins', async () => {
      resetLocalStoreCacheForTests();
      await fs.rm(dataDir, { recursive: true, force: true });

      const uid = 'test-concurrent-uid-001';
      const now = new Date().toISOString();
      const rec1: StoredLearnerRecord = {
        uid,
        profile: {
          nickname: '기록관A',
          avatarId: 'fox',
          rankLevel: 1,
          xp: 0,
          streakDays: 1,
          lastActiveDate: now.slice(0, 10),
          guideMode: 'friendly',
          theme: 'dark',
          unlockedChapters: [0, 1],
          lastStageId: '0-1',
          createdAt: now,
          updatedAt: now,
        },
        progress: {},
        mistakes: {},
        drafts: {},
      };
      const rec2: StoredLearnerRecord = {
        ...rec1,
        profile: { ...rec1.profile, nickname: '기록관B' },
      };

      const [first, second] = await Promise.all([
        createLocalLearnerIfAbsent(rec1),
        createLocalLearnerIfAbsent(rec2),
      ]);

      expect([first, second].filter(Boolean)).toHaveLength(1);
      const stored = await getLocalLearner(uid);
      expect(stored?.profile.nickname).toBe(first ? '기록관A' : '기록관B');
    });
  });
});
