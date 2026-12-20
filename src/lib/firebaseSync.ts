import type {
  JudgeScoreSheet,
  LoginSecurityState,
  ParticipantRecord,
} from './types';

/**
 * Lightweight, zero-SDK Cloud Sync Engine (Cloudflare Workers + D1 or Firebase RTDB).
 * Uses atomic per-record paths, ETag/304 zero-byte polling, visibility pause, and jitter
 * so 300+ congregation phones submitting simultaneously over church Wi-Fi / LTE never stall!
 */
export function normalizeFirebaseDbUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed.startsWith('https://')) return '';
  return trimmed;
}

export async function pushParticipantToCloud(
  dbUrl: string,
  record: ParticipantRecord
): Promise<boolean> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return false;
  const safeKey = encodeURIComponent(record.id).replace(/\./g, '%2E');
  const body = JSON.stringify(record);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${base}/zion2026/participants/${safeKey}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      if (res.ok) return true;
    } catch {
      // retry once after short backoff
    }
    if (attempt === 0) {
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  return false;
}

export async function toggleMottoLikeInCloud(
  dbUrl: string,
  participantId: string,
  delta: 1 | -1
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  const safeKey = encodeURIComponent(participantId).replace(/\./g, '%2E');
  try {
    await fetch(`${base}/zion2026/participants/${safeKey}/like.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta }),
    });
  } catch {
    // ignore transient network errors
  }
}

export async function clearAllParticipantsInCloud(
  dbUrl: string,
  adminPasscode = '9444'
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  try {
    await fetch(`${base}/zion2026/participants.json`, {
      method: 'DELETE',
      headers: { 'X-Admin-Passcode': adminPasscode },
    });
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
  try {
    await fetch(`${base}/zion2026/judgeScores/${encodeURIComponent(judgeId)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sheet),
    });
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
    await fetch(`${base}/zion2026/security.json`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(security),
    });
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
  /** Base polling interval in ms (e.g. 3000 for stage/projector, 10000 for congregation phones). */
  intervalMs?: number;
}

/**
 * Subscribes to live changes with ETag (304 Not Modified), random jitter,
 * and automatic pause while mobile tab is hidden/locked.
 */
export function subscribeToCloudRoom(
  dbUrl: string,
  onSnapshot: (snap: CloudSnapshotPayload) => void,
  options: CloudSubscribeOptions = {}
): () => void {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base || typeof window === 'undefined') return () => {};

  const baseInterval = Math.max(2500, options.intervalMs ?? 8000);
  let stopped = false;
  let inFlight = false;
  let lastEtag = '';
  let timerId: number | null = null;

  const pullFullSnapshot = async () => {
    if (stopped || inFlight) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    inFlight = true;
    try {
      const headers: Record<string, string> = {};
      if (lastEtag) headers['If-None-Match'] = lastEtag;
      const res = await fetch(`${base}/zion2026.json`, {
        cache: 'no-store',
        headers,
      });
      if (res.status === 304) return;
      if (!res.ok) return;
      const etag = res.headers.get('ETag');
      if (etag) lastEtag = etag;
      const data = await res.json();
      if (stopped) return;
      onSnapshot({
        participantsMap: data?.participants ?? null,
        judgeScoresMap: data?.judgeScores ?? null,
        security: data?.security ?? null,
      });
    } catch {
      // ignore transient network glitches
    } finally {
      inFlight = false;
    }
  };

  const scheduleNext = () => {
    if (stopped) return;
    const jitter = Math.floor(Math.random() * Math.min(2500, Math.round(baseInterval * 0.25)));
    timerId = window.setTimeout(async () => {
      await pullFullSnapshot();
      scheduleNext();
    }, baseInterval + jitter);
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      pullFullSnapshot();
    }
  };

  pullFullSnapshot();
  scheduleNext();
  document.addEventListener('visibilitychange', onVisibilityChange);

  let es: EventSource | null = null;
  const isWorkersRestBackend = base.includes('.workers.dev');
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
  };
}
