import type {
  JudgeScoreSheet,
  LoginSecurityState,
  ParticipantRecord,
} from './types';

/**
 * Lightweight, zero-SDK Firebase Realtime Database REST + Server-Sent Events (SSE) Engine.
 * Uses atomic per-record paths (`/zion2026/participants/<id>.json`, `/zion2026/judgeScores/<id>.json`)
 * so 300+ congregation phones submitting simultaneously over LTE/5G/Wi-Fi never overwrite each other!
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
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  const safeKey = encodeURIComponent(record.id).replace(/\./g, '%2E');
  try {
    await fetch(`${base}/zion2026/participants/${safeKey}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
  } catch {
    // ignore transient network errors; local state remains intact
  }
}

export async function clearAllParticipantsInCloud(
  dbUrl: string,
  adminPasscode = '4344'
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
  security: LoginSecurityState
): Promise<void> {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base) return;
  try {
    await fetch(`${base}/zion2026/security.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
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

/**
 * Subscribes to live changes from Firebase Realtime Database via native EventSource (SSE)
 * with periodic 2.5s lightweight REST fallback polling for maximum mobile Safari reliability.
 */
export function subscribeToCloudRoom(
  dbUrl: string,
  onSnapshot: (snap: CloudSnapshotPayload) => void
): () => void {
  const base = normalizeFirebaseDbUrl(dbUrl);
  if (!base || typeof window === 'undefined') return () => {};

  let stopped = false;

  const pullFullSnapshot = async () => {
    if (stopped) return;
    try {
      const res = await fetch(`${base}/zion2026.json`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (stopped) return;
      onSnapshot({
        participantsMap: data?.participants ?? null,
        judgeScoresMap: data?.judgeScores ?? null,
        security: data?.security ?? null,
      });
    } catch {
      // ignore
    }
  };

  pullFullSnapshot();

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

  const pollId = window.setInterval(pullFullSnapshot, 2000);

  return () => {
    stopped = true;
    es?.close();
    window.clearInterval(pollId);
  };
}
