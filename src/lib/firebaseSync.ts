import type {
  ActiveLoginLease,
  JudgeScoreSheet,
  LoginSecurityState,
  LoginTakeoverRequest,
  ParticipantRecord,
} from './types';

const PENDING_WRITES_STORAGE_KEY = 'zion_night_2026_pending_writes_v1';
const RECENT_SYNC_GRACE_MS = 10000;

interface PendingWriteEntry {
  record: ParticipantRecord;
  adminPasscode?: string;
  queuedAt: number;
}

// Recently synced records kept in memory for 10s so a 2s edge-cached GET snapshot never flickers new submissions
const recentlySyncedMap = new Map<string, { record: ParticipantRecord; syncedAt: number }>();
let flushInFlight = false;
let lastSyncErrorFlag = false;

export type CloudSyncHealth = 'OK' | 'SYNCING' | 'RETRY_NEEDED';

function emitSyncHealth(state: CloudSyncHealth): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent('zion-cloud-sync-health', { detail: { state } })
    );
  } catch {
    // ignore
  }
}

export function getPendingWriteCount(): number {
  return Object.keys(loadPendingWrites()).length;
}

/**
 * Lightweight, zero-SDK Cloud Sync Engine (Cloudflare Workers + D1 + Edge Cache, or Firebase RTDB).
 * - Zero-preflight GET snapshot polling (`cache: 'default'`) for 100% Cloudflare Edge Cache hit & collapsing
 * - 200-byte atomic per-session lease endpoints (100x smaller than full security.json)
 * - Persistent localStorage retry queue + AbortController timeouts so congested sanctuary Wi-Fi never loses submissions
 */
export function normalizeFirebaseDbUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed.startsWith('https://')) return '';
  return trimmed;
}

function encodeSafeKey(id: string): string {
  return encodeURIComponent(id).replace(/\./g, '%2E');
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function mergeLocalParticipant(
  older: ParticipantRecord | undefined,
  newer: ParticipantRecord
): ParticipantRecord {
  if (!older) return newer;
  return {
    ...older,
    ...newer,
    message: newer.message ?? older.message,
    motto: newer.motto
      ? {
          ...older.motto,
          ...newer.motto,
          likes: Math.max(older.motto?.likes ?? 0, newer.motto.likes ?? 0),
        }
      : older.motto,
  };
}

function loadPendingWrites(): Record<string, PendingWriteEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PENDING_WRITES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePendingWrites(map: Record<string, PendingWriteEntry>): void {
  if (typeof window === 'undefined') return;
  try {
    const keys = Object.keys(map);
    if (keys.length === 0) {
      window.localStorage.removeItem(PENDING_WRITES_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PENDING_WRITES_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore storage quota errors
  }
}

function clearAllPendingWrites(): void {
  recentlySyncedMap.clear();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(PENDING_WRITES_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

/**
 * Overlays unsynced (pending) and freshly synced (<10s) local writes onto incoming server snapshots
 * so short edge-cache windows or Wi-Fi retries never make a member's own submission disappear.
 */
export function mergePendingOverlay(
  serverMap: Record<string, ParticipantRecord> | null | undefined
): Record<string, ParticipantRecord> {
  const merged: Record<string, ParticipantRecord> = { ...(serverMap ?? {}) };
  const now = Date.now();

  for (const [id, entry] of recentlySyncedMap.entries()) {
    if (now - entry.syncedAt > RECENT_SYNC_GRACE_MS) {
      recentlySyncedMap.delete(id);
      continue;
    }
    merged[id] = mergeLocalParticipant(merged[id], entry.record);
  }

  const pending = loadPendingWrites();
  for (const [id, entry] of Object.entries(pending)) {
    if (entry?.record) {
      merged[id] = mergeLocalParticipant(merged[id], entry.record);
    }
  }
  return merged;
}

async function sendSingleParticipantPut(
  base: string,
  record: ParticipantRecord,
  adminPasscode?: string
): Promise<ParticipantRecord | null> {
  const safeKey = encodeSafeKey(record.id);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (adminPasscode) {
    headers['X-Admin-Passcode'] = adminPasscode;
  }
  const cleanPayload: ParticipantRecord = record.motto
    ? { ...record, motto: { ...record.motto, likedByMe: false } }
    : record;

  const res = await fetchWithTimeout(
    `${base}/zion2026/participants/${safeKey}.json`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify(cleanPayload),
    },
    8000
  );
  if (!res.ok) return null;
  try {
    const json = await res.json();
    if (json && json.record && typeof json.record.id === 'string') {
      return json.record as ParticipantRecord;
    }
  } catch {
    // Firebase RTDB returns the record directly or null
  }
  return cleanPayload;
}

export async function flushPendingParticipantWrites(dbUrl: string): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base || flushInFlight) return;
  const pending = loadPendingWrites();
  const entries = Object.entries(pending);
  if (entries.length === 0) return;

  flushInFlight = true;
  try {
    for (const [id, entry] of entries) {
      if (!entry?.record) continue;
      try {
        const synced = await sendSingleParticipantPut(base, entry.record, entry.adminPasscode);
        if (synced) {
          const latestPending = loadPendingWrites();
          delete latestPending[id];
          savePendingWrites(latestPending);
          recentlySyncedMap.set(id, { record: synced, syncedAt: Date.now() });
        }
      } catch {
        // Keep in pending queue for next retry cycle
      }
    }
    if (getPendingWriteCount() === 0) {
      lastSyncErrorFlag = false;
      emitSyncHealth('OK');
    }
  } finally {
    flushInFlight = false;
  }
}

export async function pushParticipantToCloud(
  dbUrl: string,
  record: ParticipantRecord,
  adminPasscode?: string
): Promise<boolean> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return false;

  // 1. Persist immediately into durable pending queue (merging message + motto if both submitted)
  const pending = loadPendingWrites();
  const mergedRecord = mergeLocalParticipant(pending[record.id]?.record, record);
  pending[record.id] = {
    record: mergedRecord,
    adminPasscode: adminPasscode || pending[record.id]?.adminPasscode,
    queuedAt: Date.now(),
  };
  savePendingWrites(pending);

  // 2. Attempt immediate delivery with progressive backoff (0s -> 1.2s -> 2.8s -> 6s)
  emitSyncHealth('SYNCING');
  const delays = [0, 1200, 2800, 6000];
  for (let attempt = 0; attempt < delays.length; attempt++) {
    if (delays[attempt] > 0) {
      await new Promise((r) => setTimeout(r, delays[attempt]));
    }
    const latestEntry = loadPendingWrites()[record.id];
    const targetRecord = latestEntry?.record ?? mergedRecord;
    try {
      const synced = await sendSingleParticipantPut(
        base,
        targetRecord,
        adminPasscode || latestEntry?.adminPasscode
      );
      if (synced) {
        const cur = loadPendingWrites();
        // Only dequeue if no newer field was added while PUT was in flight
        const afterEntry = cur[record.id];
        if (
          !afterEntry ||
          (Boolean(afterEntry.record.message) === Boolean(targetRecord.message) &&
            Boolean(afterEntry.record.motto) === Boolean(targetRecord.motto))
        ) {
          delete cur[record.id];
          savePendingWrites(cur);
        }
        recentlySyncedMap.set(record.id, { record: synced, syncedAt: Date.now() });
        lastSyncErrorFlag = false;
        emitSyncHealth(getPendingWriteCount() > 0 ? 'SYNCING' : 'OK');
        return true;
      }
    } catch {
      // Continue retry loop; durable pending queue also retries on next online/poll tick
    }
  }
  lastSyncErrorFlag = true;
  emitSyncHealth('RETRY_NEEDED');
  return false;
}

/**
 * User-triggered immediate retry button handler: flushes any unsynced submissions
 * and verifies live reachability of the sync server.
 */
export async function retryCloudConnectionNow(dbUrl: string): Promise<boolean> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return false;
  emitSyncHealth('SYNCING');
  try {
    await flushPendingParticipantWrites(base);
    if (getPendingWriteCount() > 0) {
      lastSyncErrorFlag = true;
      emitSyncHealth('RETRY_NEEDED');
      return false;
    }
    const res = await fetchWithTimeout(`${base}/zion2026.json`, { cache: 'no-cache' }, 6000);
    if (res.ok || res.status === 304) {
      lastSyncErrorFlag = false;
      emitSyncHealth('OK');
      return true;
    }
  } catch {
    // fall through
  }
  lastSyncErrorFlag = true;
  emitSyncHealth('RETRY_NEEDED');
  return false;
}

export async function deleteParticipantInCloud(
  dbUrl: string,
  participantId: string,
  adminPasscode = '9444'
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  const pending = loadPendingWrites();
  delete pending[participantId];
  savePendingWrites(pending);
  recentlySyncedMap.delete(participantId);

  const safeKey = encodeSafeKey(participantId);
  try {
    await fetchWithTimeout(
      `${base}/zion2026/participants/${safeKey}.json`,
      {
        method: 'DELETE',
        headers: { 'X-Admin-Passcode': adminPasscode },
      },
      8000
    );
  } catch {
    // ignore
  }
}

export async function toggleMottoLikeInCloud(
  dbUrl: string,
  participantId: string,
  delta: 1 | -1
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  const safeKey = encodeSafeKey(participantId);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchWithTimeout(
        `${base}/zion2026/participants/${safeKey}/like.json`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ delta }),
        },
        6000
      );
      if (res.ok || res.status === 404) return;
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 900));
      }
    }
  }
}

export async function clearAllParticipantsInCloud(
  dbUrl: string,
  adminPasscode = '9444'
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  clearAllPendingWrites();
  if (!base) return;
  try {
    await fetchWithTimeout(
      `${base}/zion2026/participants.json`,
      {
        method: 'DELETE',
        headers: { 'X-Admin-Passcode': adminPasscode },
      },
      8000
    );
  } catch {
    // ignore
  }
}

export async function pushJudgeSheetToCloud(
  dbUrl: string,
  judgeId: string,
  sheet: JudgeScoreSheet
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetchWithTimeout(
        `${base}/zion2026/judgeScores/${encodeURIComponent(judgeId)}.json`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sheet),
        },
        8000
      );
      if (res.ok) return;
    } catch {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
}

/**
 * Lightweight 200-byte single-session login lease (replaces 15-60KB full security.json upload on login!).
 */
export async function acquireLeaseInCloud(
  dbUrl: string,
  lease: ActiveLoginLease
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  const isWorkersRestBackend = base.includes('.workers.dev') || (typeof window !== 'undefined' && base === window.location.origin);
  if (!isWorkersRestBackend) return;
  const safeKey = encodeSafeKey(lease.accountKey);
  try {
    await fetchWithTimeout(
      `${base}/zion2026/security/leases/${safeKey}.json`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lease),
      },
      6000
    );
  } catch {
    // non-fatal: login still proceeds smoothly on device
  }
}

export async function releaseLeaseInCloud(
  dbUrl: string,
  accountKey: string,
  sessionToken: string
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  const isWorkersRestBackend = base.includes('.workers.dev') || (typeof window !== 'undefined' && base === window.location.origin);
  if (!isWorkersRestBackend) return;
  const safeKey = encodeSafeKey(accountKey);
  try {
    await fetchWithTimeout(
      `${base}/zion2026/security/leases/${safeKey}.json?token=${encodeURIComponent(sessionToken)}`,
      { method: 'DELETE' },
      6000
    );
  } catch {
    // ignore
  }
}

export async function submitTakeoverInCloud(
  dbUrl: string,
  requestObj: LoginTakeoverRequest
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  const isWorkersRestBackend = base.includes('.workers.dev') || (typeof window !== 'undefined' && base === window.location.origin);
  if (!isWorkersRestBackend) return;
  try {
    await fetchWithTimeout(
      `${base}/zion2026/security/takeovers.json`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestObj),
      },
      6000
    );
  } catch {
    // ignore
  }
}

export async function pushSecurityStateToCloud(
  dbUrl: string,
  security: LoginSecurityState,
  adminPasscode?: string
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (adminPasscode) {
    headers['X-Admin-Passcode'] = adminPasscode;
  }
  try {
    await fetchWithTimeout(
      `${base}/zion2026/security.json`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify(security),
      },
      8000
    );
  } catch {
    // ignore
  }
}

export interface CloudSnapshotPayload {
  participantsMap?: Record<string, ParticipantRecord> | null;
  judgeScoresMap?: Record<string, JudgeScoreSheet> | null;
  security?: LoginSecurityState | null;
}

export interface CloudSubscribeOptions {
  /** Base polling interval in ms (e.g. 2500 for stage/projector, 10000~18000 for congregation phones). */
  intervalMs?: number;
}

/**
 * Subscribes to live changes with zero-preflight Edge Cache polling, ETag deduplication,
 * automatic congestion backoff, pending-write background flushing, and visibility pause.
 */
export function subscribeToCloudRoom(
  dbUrl: string,
  onSnapshot: (snap: CloudSnapshotPayload) => void,
  options: CloudSubscribeOptions = {}
): () => void {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base || typeof window === 'undefined') return () => {};

  const baseInterval = Math.max(2500, options.intervalMs ?? 10000);
  let stopped = false;
  let inFlight = false;
  let lastAppliedEtag = '';
  let errorStreak = 0;
  let timerId: number | null = null;

  const pullFullSnapshot = async () => {
    if (stopped || inFlight) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    inFlight = true;
    try {
      // Flush any unsynced local submissions whenever network is active
      flushPendingParticipantWrites(base).catch(() => {});

      // Zero custom headers + cache:'default' => zero CORS preflight + 100% Cloudflare Edge Cache hit!
      const res = await fetchWithTimeout(
        `${base}/zion2026.json`,
        { cache: 'default' },
        7000
      );
      if (res.status === 304) {
        errorStreak = 0;
        return;
      }
      if (!res.ok) {
        errorStreak = Math.min(4, errorStreak + 1);
        if (errorStreak >= 2) emitSyncHealth('RETRY_NEEDED');
        return;
      }
      errorStreak = 0;
      if (!lastSyncErrorFlag && getPendingWriteCount() === 0) {
        emitSyncHealth('OK');
      }
      const etag = res.headers.get('ETag') || '';
      const hasPending = Object.keys(loadPendingWrites()).length > 0;
      if (etag && etag === lastAppliedEtag && !hasPending) {
        return;
      }
      const data = await res.json();
      if (stopped) return;
      if (etag) lastAppliedEtag = etag;
      onSnapshot({
        participantsMap: mergePendingOverlay(data?.participants ?? null),
        judgeScoresMap: data?.judgeScores ?? null,
        security: data?.security ?? null,
      });
    } catch {
      errorStreak = Math.min(4, errorStreak + 1);
      if (errorStreak >= 2 || getPendingWriteCount() > 0) {
        emitSyncHealth('RETRY_NEEDED');
      }
    } finally {
      inFlight = false;
    }
  };

  const scheduleNext = () => {
    if (stopped) return;
    const backoffFactor = errorStreak > 0 ? Math.min(4, 2 ** errorStreak) : 1;
    const effectiveInterval = Math.min(40000, baseInterval * backoffFactor);
    const jitter = Math.floor(
      Math.random() * Math.min(3000, Math.round(effectiveInterval * 0.25))
    );
    timerId = window.setTimeout(async () => {
      await pullFullSnapshot();
      scheduleNext();
    }, effectiveInterval + jitter);
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      pullFullSnapshot();
    }
  };

  const onOnline = () => {
    errorStreak = 0;
    flushPendingParticipantWrites(base).then(() => pullFullSnapshot());
  };

  pullFullSnapshot();
  scheduleNext();
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('online', onOnline);

  let es: EventSource | null = null;
  const isWorkersRestBackend =
    base.includes('.workers.dev') || base === window.location.origin;
  if (!isWorkersRestBackend && typeof EventSource !== 'undefined') {
    try {
      es = new EventSource(`${base}/zion2026.json`);
      es.addEventListener('put', () => {
        pullFullSnapshot();
      });
      es.addEventListener('patch', () => {
        pullFullSnapshot();
      });
    } catch {
      es = null;
    }
  }

  return () => {
    stopped = true;
    es?.close();
    if (timerId !== null) window.clearTimeout(timerId);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('online', onOnline);
  };
}
