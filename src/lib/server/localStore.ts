import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  LearnerProfile,
  MistakeRecord,
  StageDraft,
  StageProgress,
} from '@/lib/types/learner';

export interface StoredLearnerRecord {
  uid: string;
  profile: LearnerProfile;
  progress: Record<string, StageProgress>;
  mistakes: Record<string, MistakeRecord>;
  drafts: Record<string, StageDraft>;
}

const DATA_DIR = path.join(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'learners.json');

interface GlobalStoreState {
  writeChain: Promise<void>;
  cache: Record<string, StoredLearnerRecord> | null;
  loadPromise: Promise<Record<string, StoredLearnerRecord>> | null;
  dirReady: boolean;
}

const globalForStore = globalThis as typeof globalThis & {
  __scriptGuildStoreState?: GlobalStoreState;
};

function getStoreState(): GlobalStoreState {
  if (!globalForStore.__scriptGuildStoreState) {
    globalForStore.__scriptGuildStoreState = {
      writeChain: Promise.resolve(),
      cache: null,
      loadPromise: null,
      dirReady: false,
    };
  }
  return globalForStore.__scriptGuildStoreState;
}

async function readStoreFromDisk(): Promise<Record<string, StoredLearnerRecord>> {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    if (!raw.trim()) return {};
    return JSON.parse(raw) as Record<string, StoredLearnerRecord>;
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
      return {};
    }
    throw err;
  }
}

async function ensureCacheLoaded(): Promise<Record<string, StoredLearnerRecord>> {
  const st = getStoreState();
  if (st.cache !== null) return st.cache;
  if (!st.loadPromise) {
    st.loadPromise = readStoreFromDisk()
      .then((loaded) => {
        st.cache = loaded;
        return loaded;
      })
      .finally(() => {
        st.loadPromise = null;
      });
  }
  return st.loadPromise;
}

async function writeStoreToDisk(store: Record<string, StoredLearnerRecord>): Promise<void> {
  const st = getStoreState();
  if (!st.dirReady) {
    await fs.mkdir(DATA_DIR, { recursive: true });
    st.dirReady = true;
  }
  const tmpFile = `${DATA_FILE}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(store), 'utf8');
  await fs.rename(tmpFile, DATA_FILE);
}

function enqueueWrite<T>(fn: (store: Record<string, StoredLearnerRecord>) => Promise<T>): Promise<T> {
  const st = getStoreState();
  const op = st.writeChain.catch(() => {}).then(async () => {
    const store = await ensureCacheLoaded();
    return fn(store);
  });
  st.writeChain = op.then(
    () => undefined,
    () => undefined
  );
  return op;
}

export async function getLocalLearner(uid: string): Promise<StoredLearnerRecord | null> {
  const store = await ensureCacheLoaded();
  return store[uid] ?? null;
}

export async function hasAnyLocalLearner(uids: string[]): Promise<Set<string>> {
  const store = await ensureCacheLoaded();
  const found = new Set<string>();
  for (const uid of uids) {
    if (store[uid]) found.add(uid);
  }
  return found;
}

export async function createLocalLearnerIfAbsent(record: StoredLearnerRecord): Promise<boolean> {
  return enqueueWrite(async (store) => {
    if (store[record.uid]) return false;
    store[record.uid] = record;
    await writeStoreToDisk(store);
    return true;
  });
}

export async function saveLocalLearner(record: StoredLearnerRecord): Promise<void> {
  return enqueueWrite(async (store) => {
    store[record.uid] = record;
    await writeStoreToDisk(store);
  });
}

export async function updateLocalLearnerPartial(
  uid: string,
  updater: (prev: StoredLearnerRecord) => StoredLearnerRecord
): Promise<StoredLearnerRecord | null> {
  return enqueueWrite(async (store) => {
    const existing = store[uid];
    if (!existing) return null;
    const updated = updater(existing);
    store[uid] = updated;
    await writeStoreToDisk(store);
    return updated;
  });
}

export function resetLocalStoreCacheForTests(): void {
  const st = getStoreState();
  st.cache = null;
  st.loadPromise = null;
  st.dirReady = false;
}
