import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronUp,
  Home,
  Lock,
  Mic,
  Monitor,
  Presentation,
  QrCode,
  RotateCcw,
  Sparkles,
  Tv,
} from 'lucide-react';
import { MemberPortal } from './components/MemberPortal';
import { PasscodeModal } from './components/PasscodeModal';
import type { BriefingStageStep } from './components/LiveBriefingPresenterView';
import { DEFAULT_LANTERN_WALL_CUE_INDEX } from './lib/broadcastCues';
import {
  acquireLeaseInCloud,
  clearAllParticipantsInCloud,
  type CloudSyncHealth,
  deleteCueAudioInCloud,
  deleteParticipantInCloud,
  fetchRemoteControlState,
  fetchStaffRosterFromCloud,
  getPendingWriteCount,
  normalizeFirebaseDbUrl,
  pushJudgeSheetToCloud,
  pushParticipantToCloud,
  pushRemoteControlState,
  pushSecurityStateToCloud,
  releaseLeaseInCloud,
  resetStaffPinInCloud,
  resolveDisputeInCloud,
  retryCloudConnectionNow,
  saveStaffRosterToCloud,
  sendRemoteCommand,
  submitDisputeToCloud,
  submitTakeoverInCloud,
  subscribeToCloudRoom,
  toggleMottoLikeInCloud,
  uploadCueAudioToCloud,
} from './lib/firebaseSync';

// Code-split heavy admin / projector / briefing views so congregation phones (?join=1) load 4x faster!
const AdminPanel = lazy(() => import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel })));
const BroadcastControlDesk = lazy(() =>
  import('./components/BroadcastControlDesk').then((m) => ({ default: m.BroadcastControlDesk }))
);
const BroadcastProjectorView = lazy(() =>
  import('./components/BroadcastProjectorView').then((m) => ({ default: m.BroadcastProjectorView }))
);
const DemoScenarioLauncher = lazy(() =>
  import('./components/DemoScenarioLauncher').then((m) => ({ default: m.DemoScenarioLauncher }))
);
const JudgePortal = lazy(() => import('./components/JudgePortal').then((m) => ({ default: m.JudgePortal })));
const LiveBriefingPresenterView = lazy(() =>
  import('./components/LiveBriefingPresenterView').then((m) => ({ default: m.LiveBriefingPresenterView }))
);
const McStageView = lazy(() => import('./components/McStageView').then((m) => ({ default: m.McStageView })));
const PastorView = lazy(() => import('./components/PastorView').then((m) => ({ default: m.PastorView })));
const QrModal = lazy(() => import('./components/QrModal').then((m) => ({ default: m.QrModal })));
const RehearsalSubApp = lazy(() =>
  import('./components/RehearsalSubApp').then((m) => ({ default: m.RehearsalSubApp }))
);
import { createInitialSampleParticipants } from './lib/sampleData';
import { computeRankedMottos, makeParticipantId, stripYearPrefix } from './lib/scoring';
import {
  acquireAccountLease,
  createInitialLoginSecurityState,
  getMyAnonymousSessionToken,
  makeAccountKey,
  releaseAccountLease,
  resolveLoginTakeoverRequest,
  submitLoginTakeoverRequest,
} from './lib/sessionGuard';
import { createInitialTalentState } from './lib/talentScoring';
import type {
  AccountRoleType,
  ActiveRoleView,
  AppConfig,
  BroadcastRemoteState,
  CueAudioMeta,
  Department,
  DisputeRequest,
  EventPhase,
  JudgeAccount,
  LoginSecurityState,
  ParticipantRecord,
  SampleScenarioId,
  StickerFontId,
  StickerThemeId,
  TalentCategoryId,
  TalentState,
} from './lib/types';
import { EVENT_CLOSE_ISO, EVENT_OPEN_ISO } from './lib/useCountdown';

const STORAGE_KEYS = {
  PARTICIPANTS: 'zion_night_2026_participants_v4',
  CONFIG: 'zion_night_2026_config_v4',
  DEVICE_LOCK: 'zion_night_2026_device_lock_v4',
  DISPUTES: 'zion_night_2026_disputes_v4',
  TALENT: 'zion_night_2026_talent_v4',
  REMOTE: 'zion_night_2026_remote_v2',
  SECURITY: 'zion_night_2026_security_v1',
};

const SYNC_CHANNEL_NAME = 'zion_night_2026_v2_bus';

const DEFAULT_CLOUD_SYNC_URL = 'https://zion-night-sync.amaninza.workers.dev';
const MY_LIKED_STORAGE_KEY = 'zion_night_2026_my_liked_v1';

const DEFAULT_CONFIG: AppConfig = {
  mode: 'SAMPLE',
  phaseMode: 'OPEN',
  officialMottoYearLabel: '신 44년',
  officialMottoAnswer: '사명완수의 해',
  adminName: '정지남',
  adminPasscode: '9444',
  pastorName: '강사님',
  pastorPasscode: '1231',
  mcName: '사회자',
  mcPasscode: '2026',
  firebaseDbUrl: DEFAULT_CLOUD_SYNC_URL,
};

const DEFAULT_REMOTE_STATE: BroadcastRemoteState = {
  cueIndex: DEFAULT_LANTERN_WALL_CUE_INDEX,
  bgmVolume: 0.85,
  bgmDissolveMuted: false,
  awardCutoffCount: 3,
  empathyCutoffCount: 3,
  streamPaused: false,
  actionSeq: 0,
  backdropOverlayOn: false,
  activeAudioSlotId: null,
  audioAction: 'IDLE',
  audioActionSeq: 0,
  audioDucked: false,
  completedCueIds: [],
  talentVotingLocked: false,
  updatedAt: 0,
};

function computeRealTimePhase(): EventPhase {
  const now = new Date();
  const openTime = new Date(EVENT_OPEN_ISO);
  const closeTime = new Date(EVENT_CLOSE_ISO);

  if (now < openTime) return 'BEFORE_OPEN';
  if (now <= closeTime) return 'OPEN';
  return 'CLOSED_WAITING';
}

function getInitialUrlFlags(): {
  isRehearsalUrl: boolean;
  isCleanJoinUrl: boolean;
  isDirectBriefingUrl: boolean;
  isStaffUrl: boolean;
  windowMode: 'projector' | 'control' | null;
  dbFromUrl: string;
} {
  if (typeof window === 'undefined') {
    return {
      isRehearsalUrl: false,
      isCleanJoinUrl: false,
      isDirectBriefingUrl: false,
      isStaffUrl: false,
      windowMode: null,
      dbFromUrl: '',
    };
  }
  const params = new URLSearchParams(window.location.search);
  const isRehearsalUrl = params.get('rehearsal') === '1';
  const isCleanJoinUrl = params.get('join') === '1';
  const isDirectBriefingUrl = params.get('briefing') === '1';
  const isStaffUrl = params.get('staff') === '1';
  const w = params.get('window');
  const windowMode =
    w === 'projector' || w === 'control' || w === 'remote' ? (w === 'remote' ? 'control' : w) : null;
  const dbFromUrl = normalizeFirebaseDbUrl(params.get('db') ?? '');
  return { isRehearsalUrl, isCleanJoinUrl, isDirectBriefingUrl, isStaffUrl, windowMode, dbFromUrl };
}

export function App() {
  const urlFlags = useMemo(() => getInitialUrlFlags(), []);
  const mySessionToken = useMemo(() => getMyAnonymousSessionToken(), []);

  const [config, setConfig] = useState<AppConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONFIG);
      const base = saved ? { ...DEFAULT_CONFIG, ...JSON.parse(saved) } : DEFAULT_CONFIG;
      const syncedUrl = urlFlags.dbFromUrl || base.firebaseDbUrl || DEFAULT_CLOUD_SYNC_URL;
      const safePhase: AppConfig['phaseMode'] = urlFlags.isCleanJoinUrl
        ? 'AUTO'
        : urlFlags.isDirectBriefingUrl
        ? 'OPEN'
        : base.phaseMode;
      // Auto-migrate legacy default admin ('관리자' / '4344') -> '정지남' / '9444'
      const migratedAdminName =
        !base.adminName || base.adminName === '관리자' ? '정지남' : base.adminName;
      const migratedAdminCode =
        !base.adminPasscode || base.adminPasscode === '4344' ? '9444' : base.adminPasscode;
      return {
        ...base,
        adminName: migratedAdminName,
        adminPasscode: migratedAdminCode,
        firebaseDbUrl: syncedUrl,
        phaseMode: safePhase,
      };
    } catch {
      return {
        ...DEFAULT_CONFIG,
        firebaseDbUrl: urlFlags.dbFromUrl || DEFAULT_CLOUD_SYNC_URL,
        phaseMode: urlFlags.isCleanJoinUrl ? 'AUTO' : 'OPEN',
      };
    }
  });

  const [myLikedIds, setMyLikedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(MY_LIKED_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const myLikedIdsRef = useRef<Set<string>>(new Set(myLikedIds));
  useEffect(() => {
    myLikedIdsRef.current = new Set(myLikedIds);
    try {
      localStorage.setItem(MY_LIKED_STORAGE_KEY, JSON.stringify(myLikedIds));
    } catch {
      // ignore
    }
  }, [myLikedIds]);

  const [participants, setParticipants] = useState<ParticipantRecord[]>(() => {
    // On real congregation ?join=1 or live ?briefing=1, NEVER prefill 40 fake sample people!
    // Real live participants arrive immediately from Cloudflare D1 (0명 -> 1명 -> 2명...).
    if (urlFlags.isCleanJoinUrl || urlFlags.isDirectBriefingUrl) {
      return [];
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PARTICIPANTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return createInitialSampleParticipants();
  });

  const [disputes, setDisputes] = useState<DisputeRequest[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DISPUTES);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [talentState, setTalentState] = useState<TalentState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TALENT);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.teams) && Array.isArray(parsed.judges)) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return createInitialTalentState();
  });

  const [remoteState, setRemoteState] = useState<BroadcastRemoteState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.REMOTE);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.cueIndex === 'number') {
          return { ...DEFAULT_REMOTE_STATE, ...parsed };
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_REMOTE_STATE;
  });

  const [securityState, setSecurityState] = useState<LoginSecurityState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SECURITY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.activeLeases === 'object') {
          return {
            activeLeases: parsed.activeLeases ?? {},
            takeoverRequests: Array.isArray(parsed.takeoverRequests)
              ? parsed.takeoverRequests
              : [],
          };
        }
      }
    } catch {
      // ignore
    }
    return createInitialLoginSecurityState();
  });

  const [deviceLockedUserId, setDeviceLockedUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.DEVICE_LOCK);
    } catch {
      return null;
    }
  });

  // Track which accountKey THIS tab is actively logged in as (so Admin takeover kicks out the old tab immediately!)
  const [myActiveAccountKey, setMyActiveAccountKey] = useState<string | null>(null);
  const [revokedNotice, setRevokedNotice] = useState<string | null>(null);

  // BroadcastChannel for instantaneous (<5ms) Dual-Monitor & Same-Device Window Sync
  const bcRef = useRef<BroadcastChannel | null>(null);
  const suppressBroadcastRef = useRef(false);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
    bcRef.current = bc;

    bc.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      suppressBroadcastRef.current = true;
      try {
        if (msg.type === 'SYNC_REMOTE' && msg.payload) {
          const incomingTs = Number(msg.payload.updatedAt) || Date.now();
          lastRemoteServerAtRef.current = Math.max(lastRemoteServerAtRef.current, incomingTs);
          localRemoteMutationHoldUntilRef.current = Date.now() + 2600;
          setRemoteState((prev) => ({ ...prev, ...msg.payload }));
        } else if (msg.type === 'SYNC_TALENT' && msg.payload) {
          setTalentState(msg.payload);
        } else if (msg.type === 'SYNC_PARTICIPANTS' && Array.isArray(msg.payload)) {
          setParticipants(msg.payload);
        } else if (msg.type === 'SYNC_CONFIG' && msg.payload) {
          setConfig((prev) => ({ ...prev, ...msg.payload }));
        } else if (msg.type === 'SYNC_SECURITY' && msg.payload) {
          setSecurityState(msg.payload);
        }
      } finally {
        window.setTimeout(() => {
          suppressBroadcastRef.current = false;
        }, 0);
      }
    };

    return () => {
      bc.close();
      bcRef.current = null;
    };
  }, []);

  // Optional Real-Time Cross-Device Cloud Sync (Cloudflare Workers + D1 / Firebase RTDB)
  const activeCloudDbUrl = useMemo(
    () => normalizeFirebaseDbUrl(config.firebaseDbUrl),
    [config.firebaseDbUrl]
  );

  // Navigation & Scenario States (declared before cloud poll interval selection)
  const [scenarioScreen, setScenarioScreen] = useState<'LAUNCHER' | 'REHEARSAL' | 'APP'>(() => {
    if (urlFlags.isRehearsalUrl) return 'REHEARSAL';
    if (urlFlags.windowMode || urlFlags.isCleanJoinUrl || urlFlags.isDirectBriefingUrl) return 'APP';
    return 'LAUNCHER';
  });

  const [roleView, setRoleView] = useState<ActiveRoleView>(() => {
    if (urlFlags.windowMode === 'projector') return 'BROADCAST';
    if (urlFlags.windowMode === 'control') return 'CONTROL';
    if (urlFlags.isDirectBriefingUrl) return 'LIVE_BRIEFING';
    return 'MEMBER';
  });

  const [currentUser, setCurrentUser] = useState<ParticipantRecord | null>(null);
  const [staffPinSet, setStaffPinSet] = useState<Record<string, boolean>>({});
  const [staffRosterHashes, setStaffRosterHashes] = useState<string[]>([]);
  const [audioCatalog, setAudioCatalog] = useState<Record<string, CueAudioMeta>>({});
  const lastRemoteServerAtRef = useRef<number>(0);
  const localRemoteMutationHoldUntilRef = useRef<number>(0);

  // Fast 2.5s polling for sanctuary projector / briefing / control desk;
  // quiet 18s while typing on login screen, gentle 10s after login (all served via Cloudflare Edge Cache!)
  const cloudPollIntervalMs =
    roleView === 'LIVE_BRIEFING' ||
    roleView === 'BROADCAST' ||
    roleView === 'CONTROL' ||
    roleView === 'PASTOR' ||
    roleView === 'MC' ||
    roleView === 'ADMIN'
      ? 2500
      : currentUser
        ? 10000
        : 18000;

  useEffect(() => {
    if (!activeCloudDbUrl) return;
    return subscribeToCloudRoom(
      activeCloudDbUrl,
      (snap) => {
        if (snap.participantsMap !== undefined) {
          const likedSet = myLikedIdsRef.current;
          const list = snap.participantsMap
            ? Object.values(snap.participantsMap)
                .map((rec) =>
                  rec.motto
                    ? { ...rec, motto: { ...rec.motto, likedByMe: likedSet.has(rec.id) } }
                    : rec
                )
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            : [];
          setParticipants(list);
        }
        if (snap.judgeScoresMap) {
          setTalentState((prev) => ({
            ...prev,
            scores: { ...prev.scores, ...snap.judgeScoresMap },
          }));
        }
        if (snap.security && typeof snap.security.activeLeases === 'object') {
          setSecurityState({
            activeLeases: snap.security.activeLeases ?? {},
            takeoverRequests: Array.isArray(snap.security.takeoverRequests)
              ? snap.security.takeoverRequests
              : [],
          });
        }
        if (Array.isArray(snap.disputes)) {
          setDisputes(snap.disputes);
        }
        if (snap.staffPinSet && typeof snap.staffPinSet === 'object') {
          setStaffPinSet(snap.staffPinSet);
        }
        if (Array.isArray(snap.staffRosterHashes)) {
          setStaffRosterHashes(snap.staffRosterHashes);
        }
      },
      { intervalMs: cloudPollIntervalMs }
    );
  }, [activeCloudDbUrl, cloudPollIntervalMs]);

  // Real-time 1.2s Studio Remote Sync (1번 모니터 <-> 2번 모니터 <-> 원격 폰 <-> 피클 미니앱!)
  useEffect(() => {
    const isStudioRole = roleView === 'BROADCAST' || roleView === 'CONTROL';
    if (!isStudioRole || !activeCloudDbUrl) return;
    let stopped = false;

    const pullRemote = async () => {
      if (stopped) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const snap = await fetchRemoteControlState(activeCloudDbUrl);
      if (stopped || !snap) return;
      setAudioCatalog(snap.audioCatalog);
      const serverTs = Number(snap.remoteState.updatedAt) || 0;
      const withinLocalHold = Date.now() < localRemoteMutationHoldUntilRef.current;
      if (serverTs > lastRemoteServerAtRef.current && (!withinLocalHold || serverTs > lastRemoteServerAtRef.current + 800)) {
        lastRemoteServerAtRef.current = serverTs;
        suppressBroadcastRef.current = true;
        setRemoteState((prev) => ({ ...prev, ...snap.remoteState }));
        window.setTimeout(() => {
          suppressBroadcastRef.current = false;
        }, 0);
        if (typeof snap.remoteState.talentVotingLocked === 'boolean') {
          setTalentState((prev) =>
            prev.votingLocked === snap.remoteState.talentVotingLocked
              ? prev
              : { ...prev, votingLocked: Boolean(snap.remoteState.talentVotingLocked) }
          );
        }
      }
    };

    pullRemote();
    const id = window.setInterval(pullRemote, 1200);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, [roleView, activeCloudDbUrl]);

  // When Admin opens BroadcastControlDesk from any PC/phone, pull latest saved staff roster from Cloudflare D1!
  useEffect(() => {
    if (roleView !== 'CONTROL' || !activeCloudDbUrl) return;
    fetchStaffRosterFromCloud(activeCloudDbUrl, config.adminPasscode).then((res) => {
      if (!res) return;
      setStaffPinSet(res.staffPinSet);
      setConfig((prev) => ({
        ...prev,
        adminName: res.roster.adminName || prev.adminName,
        adminPasscode: res.roster.adminPhoneLast4 || prev.adminPasscode,
        pastorName: res.roster.pastorName || prev.pastorName,
        pastorPasscode: res.roster.pastorPhoneLast4 || prev.pastorPasscode,
        mcName: res.roster.mcName || prev.mcName,
        mcPasscode: res.roster.mcPhoneLast4 || prev.mcPasscode,
      }));
      if (Array.isArray(res.roster.judges) && res.roster.judges.length > 0) {
        setTalentState((prev) => ({ ...prev, judges: res.roster.judges }));
      }
    });
  }, [roleView, activeCloudDbUrl, config.adminPasscode]);

  // Persist changes locally + broadcast to paired windows
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PARTICIPANTS, JSON.stringify(participants));
      if (!suppressBroadcastRef.current) {
        bcRef.current?.postMessage({ type: 'SYNC_PARTICIPANTS', payload: participants });
      }
    } catch {
      // ignore
    }
  }, [participants]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(config));
      if (!suppressBroadcastRef.current) {
        bcRef.current?.postMessage({ type: 'SYNC_CONFIG', payload: config });
      }
    } catch {
      // ignore
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DISPUTES, JSON.stringify(disputes));
    } catch {
      // ignore
    }
  }, [disputes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TALENT, JSON.stringify(talentState));
      if (!suppressBroadcastRef.current) {
        bcRef.current?.postMessage({ type: 'SYNC_TALENT', payload: talentState });
      }
    } catch {
      // ignore
    }
  }, [talentState]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.REMOTE, JSON.stringify(remoteState));
      if (!suppressBroadcastRef.current) {
        bcRef.current?.postMessage({ type: 'SYNC_REMOTE', payload: remoteState });
      }
    } catch {
      // ignore
    }
  }, [remoteState]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SECURITY, JSON.stringify(securityState));
      if (!suppressBroadcastRef.current) {
        bcRef.current?.postMessage({ type: 'SYNC_SECURITY', payload: securityState });
      }
    } catch {
      // ignore
    }
  }, [securityState]);

  useEffect(() => {
    try {
      if (deviceLockedUserId) {
        localStorage.setItem(STORAGE_KEYS.DEVICE_LOCK, deviceLockedUserId);
      } else {
        localStorage.removeItem(STORAGE_KEYS.DEVICE_LOCK);
      }
    } catch {
      // ignore
    }
  }, [deviceLockedUserId]);

  useEffect(() => {
    const onStorageSync = (e: StorageEvent) => {
      if (!e.newValue) return;
      suppressBroadcastRef.current = true;
      try {
        if (e.key === STORAGE_KEYS.PARTICIPANTS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setParticipants(parsed);
        } else if (e.key === STORAGE_KEYS.CONFIG) {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') {
            setConfig((prev) => ({ ...prev, ...parsed }));
          }
        } else if (e.key === STORAGE_KEYS.TALENT) {
          const parsed = JSON.parse(e.newValue);
          if (parsed && Array.isArray(parsed.teams)) setTalentState(parsed);
        } else if (e.key === STORAGE_KEYS.REMOTE) {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed.cueIndex === 'number') {
            const incomingTs = Number(parsed.updatedAt) || Date.now();
            lastRemoteServerAtRef.current = Math.max(lastRemoteServerAtRef.current, incomingTs);
            localRemoteMutationHoldUntilRef.current = Date.now() + 2600;
            setRemoteState((prev) => ({ ...prev, ...parsed }));
          }
        } else if (e.key === STORAGE_KEYS.SECURITY) {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed.activeLeases === 'object') {
            setSecurityState(parsed);
          }
        }
      } catch {
        // ignore
      } finally {
        window.setTimeout(() => {
          suppressBroadcastRef.current = false;
        }, 0);
      }
    };
    window.addEventListener('storage', onStorageSync);
    return () => window.removeEventListener('storage', onStorageSync);
  }, []);

  // Secondary UI & Briefing States

  const [briefingStep, setBriefingStep] = useState<BriefingStageStep>('STEP_0_TITLE_COVER');
  const [activeJudge, setActiveJudge] = useState<JudgeAccount | null>(() => null);
  const [footerGuardArmed, setFooterGuardArmed] = useState<'PASTOR' | 'MC' | 'ADMIN' | null>(null);
  const [loginPrefill, setLoginPrefill] = useState<{
    department: Department;
    name: string;
    phoneLast4: string;
  } | null>(null);

  const [demoBarCollapsed, setDemoBarCollapsed] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [passcodeTarget, setPasscodeTarget] = useState<'ADMIN' | 'PASTOR' | 'MC' | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [cloudSyncHealth, setCloudSyncHealth] = useState<CloudSyncHealth>(() =>
    getPendingWriteCount() > 0 ? 'SYNCING' : 'OK'
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  useEffect(() => {
    const onHealth = (ev: Event) => {
      const detail = (ev as CustomEvent<{ state?: CloudSyncHealth }>).detail;
      if (detail?.state) {
        setCloudSyncHealth(detail.state);
      }
    };
    const onOffline = () => setCloudSyncHealth('RETRY_NEEDED');
    window.addEventListener('zion-cloud-sync-health', onHealth);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('zion-cloud-sync-health', onHealth);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleManualRetryCloudSync = useCallback(async () => {
    if (!activeCloudDbUrl) return;
    const ok = await retryCloudConnectionNow(activeCloudDbUrl);
    if (ok) {
      showToast('서버 연결 및 데이터 동기화가 정상 완료되었습니다!');
    } else {
      showToast('아직 연결이 지연되고 있습니다. Wi-Fi를 끄고 LTE/5G로 다시 시도해 주세요.');
    }
  }, [activeCloudDbUrl, showToast]);

  const handleSaveStaffRosterToCloud = useCallback(async () => {
    if (!activeCloudDbUrl) return;
    const ok = await saveStaffRosterToCloud(
      activeCloudDbUrl,
      {
        adminName: config.adminName || '정지남',
        adminPhoneLast4: config.adminPasscode,
        pastorName: config.pastorName || '강사님',
        pastorPhoneLast4: config.pastorPasscode,
        mcName: config.mcName || '사회자',
        mcPhoneLast4: config.mcPasscode || '2026',
        judges: talentState.judges,
      },
      config.adminPasscode
    );
    if (ok) {
      showToast('관리자·강사님·사회자·심사위원 명단이 서버에 저장되어 모든 기기에 즉시 반영되었습니다!');
    } else {
      showToast('명단 저장에 실패했습니다. 네트워크 상태를 확인해 주세요.');
    }
  }, [activeCloudDbUrl, config, talentState.judges, showToast]);

  const handleResetStaffPin = useCallback(
    async (accountKey: string, label: string) => {
      if (!activeCloudDbUrl) return;
      const ok = await resetStaffPinInCloud(activeCloudDbUrl, accountKey, config.adminPasscode);
      if (ok) {
        setStaffPinSet((prev) => {
          const next = { ...prev };
          delete next[accountKey];
          return next;
        });
        showToast(`[${label}] 전용 비밀번호가 초기화되었습니다. 다음 로그인 시 새 4자리 비밀번호를 설정할 수 있습니다.`);
      } else {
        showToast('비밀번호 초기화에 실패했습니다.');
      }
    },
    [activeCloudDbUrl, config.adminPasscode, showToast]
  );

  const handleAcquireAccountLease = useCallback(
    (params: {
      accountKey: string;
      roleType: AccountRoleType;
      displayName: string;
      department?: Department;
    }) => {
      setMyActiveAccountKey(params.accountKey);
      setSecurityState((prev) => {
        const next = acquireAccountLease(prev, {
          ...params,
          sessionToken: mySessionToken,
        });
        const myLease = next.activeLeases[params.accountKey];
        if (activeCloudDbUrl && myLease) {
          acquireLeaseInCloud(activeCloudDbUrl, myLease);
        }
        return next;
      });
    },
    [mySessionToken, activeCloudDbUrl]
  );

  const handleReleaseMyLeaseAndLogout = useCallback(
    (nextRole: ActiveRoleView = 'MEMBER') => {
      if (myActiveAccountKey) {
        const keyToRelease = myActiveAccountKey;
        setMyActiveAccountKey(null);
        setSecurityState((prev) => releaseAccountLease(prev, keyToRelease, mySessionToken));
        if (activeCloudDbUrl) {
          releaseLeaseInCloud(activeCloudDbUrl, keyToRelease, mySessionToken);
        }
      }
      setCurrentUser(null);
      setActiveJudge(null);
      setLoginPrefill(null);
      setRoleView(nextRole);
    },
    [myActiveAccountKey, mySessionToken, activeCloudDbUrl]
  );

  const handleRequestLoginTakeover = useCallback(
    (params: {
      accountKey: string;
      roleType: AccountRoleType;
      displayName: string;
      department?: Department;
      phoneLast4Masked: string;
    }) => {
      setSecurityState((prev) => {
        const { nextState, request } = submitLoginTakeoverRequest(prev, {
          ...params,
          requesterToken: mySessionToken,
        });
        if (activeCloudDbUrl) {
          submitTakeoverInCloud(activeCloudDbUrl, request);
        }
        return nextState;
      });
      showToast('관리자에게 본인 확인 승인 요청을 보냈습니다.');
    },
    [mySessionToken, activeCloudDbUrl, showToast]
  );

  const handleResolveLoginTakeover = useCallback(
    (requestId: string, approve: boolean) => {
      setSecurityState((prev) => {
        const next = resolveLoginTakeoverRequest(prev, requestId, approve);
        if (activeCloudDbUrl) pushSecurityStateToCloud(activeCloudDbUrl, next, config.adminPasscode);
        return next;
      });
      showToast(
        approve
          ? '본인 확인 승인 완료! 기존 접속자의 로그인을 차단하고 새 접속을 허용했습니다.'
          : '접속 전환 요청을 반려했습니다.'
      );
    },
    [activeCloudDbUrl, config.adminPasscode, showToast]
  );

  const handleClearAllLoginLeases = useCallback(() => {
    const clean = createInitialLoginSecurityState();
    setSecurityState(clean);
    if (activeCloudDbUrl) pushSecurityStateToCloud(activeCloudDbUrl, clean, config.adminPasscode);
    showToast('접속 중 계정 잠금 상태가 모두 초기화되었습니다.');
  }, [activeCloudDbUrl, config.adminPasscode, showToast]);

  // Real-time 1-second phase watcher (06:00 OPEN ~ 23:00 CLOSE)
  const [autoPhase, setAutoPhase] = useState<EventPhase>(() => computeRealTimePhase());

  useEffect(() => {
    if (config.phaseMode !== 'AUTO') return;
    setAutoPhase(computeRealTimePhase());
    const id = window.setInterval(() => {
      setAutoPhase(computeRealTimePhase());
    }, 1000);
    return () => window.clearInterval(id);
  }, [config.phaseMode]);

  const effectivePhase: EventPhase = config.phaseMode === 'AUTO' ? autoPhase : config.phaseMode;

  const rankedEntries = useMemo(
    () => computeRankedMottos(participants, config.officialMottoAnswer),
    [participants, config.officialMottoAnswer]
  );

  const handleUpdateRemoteState = useCallback(
    (patch: Partial<BroadcastRemoteState>) => {
      const now = Date.now();
      lastRemoteServerAtRef.current = now;
      localRemoteMutationHoldUntilRef.current = now + 2600;
      setRemoteState((prev) => ({
        ...prev,
        ...patch,
        updatedAt: now,
      }));
      if (activeCloudDbUrl) {
        pushRemoteControlState(activeCloudDbUrl, patch, config.adminPasscode).then((saved) => {
          if (saved && saved.updatedAt >= lastRemoteServerAtRef.current) {
            lastRemoteServerAtRef.current = saved.updatedAt;
            suppressBroadcastRef.current = true;
            setRemoteState((prev) => ({ ...prev, ...saved }));
            window.setTimeout(() => {
              suppressBroadcastRef.current = false;
            }, 0);
          }
        });
      }
    },
    [activeCloudDbUrl, config.adminPasscode]
  );

  const handleTriggerRemoteAction = useCallback(
    (actionType: 'RESCUE_ABSENT' | 'RESET_ABSENT' | 'SIMULATE_LANTERN') => {
      const now = Date.now();
      lastRemoteServerAtRef.current = now;
      localRemoteMutationHoldUntilRef.current = now + 2600;
      setRemoteState((prev) => {
        const nextSeq = (prev.actionSeq || 0) + 1;
        if (activeCloudDbUrl) {
          pushRemoteControlState(
            activeCloudDbUrl,
            { actionType, actionSeq: nextSeq },
            config.adminPasscode
          );
        }
        return {
          ...prev,
          actionType,
          actionSeq: nextSeq,
          updatedAt: now,
        };
      });
    },
    [activeCloudDbUrl, config.adminPasscode]
  );

  const handleToggleBackdrop = useCallback(() => {
    const now = Date.now();
    lastRemoteServerAtRef.current = now;
    localRemoteMutationHoldUntilRef.current = now + 2600;
    setRemoteState((prev) => ({
      ...prev,
      backdropOverlayOn: !prev.backdropOverlayOn,
      updatedAt: now,
    }));
    if (activeCloudDbUrl) {
      sendRemoteCommand(activeCloudDbUrl, { cmd: 'TOGGLE_BACKDROP' }, config.adminPasscode).then(
        (saved) => {
          if (saved && saved.updatedAt >= lastRemoteServerAtRef.current) {
            lastRemoteServerAtRef.current = saved.updatedAt;
            suppressBroadcastRef.current = true;
            setRemoteState((prev) => ({ ...prev, ...saved }));
            window.setTimeout(() => {
              suppressBroadcastRef.current = false;
            }, 0);
          }
        }
      );
    }
  }, [activeCloudDbUrl, config.adminPasscode]);

  const handleToggleUnderbed = useCallback(() => {
    const now = Date.now();
    lastRemoteServerAtRef.current = now;
    localRemoteMutationHoldUntilRef.current = now + 2600;
    setRemoteState((prev) => ({
      ...prev,
      audioDucked: !prev.audioDucked,
      updatedAt: now,
    }));
    if (activeCloudDbUrl) {
      sendRemoteCommand(activeCloudDbUrl, { cmd: 'TOGGLE_UNDERBED' }, config.adminPasscode).then(
        (saved) => {
          if (saved && saved.updatedAt >= lastRemoteServerAtRef.current) {
            lastRemoteServerAtRef.current = saved.updatedAt;
            suppressBroadcastRef.current = true;
            setRemoteState((prev) => ({ ...prev, ...saved }));
            window.setTimeout(() => {
              suppressBroadcastRef.current = false;
            }, 0);
          }
        }
      );
    }
  }, [activeCloudDbUrl, config.adminPasscode]);

  const handleToggleCueAudio = useCallback(
    (slotId: string) => {
      const now = Date.now();
      lastRemoteServerAtRef.current = now;
      localRemoteMutationHoldUntilRef.current = now + 2600;
      setRemoteState((prev) => {
        const isSamePlaying = prev.activeAudioSlotId === slotId && prev.audioAction === 'PLAY';
        return {
          ...prev,
          activeAudioSlotId: isSamePlaying ? null : slotId,
          audioAction: isSamePlaying ? 'FADE_STOP' : 'PLAY',
          audioActionSeq: (prev.audioActionSeq || 0) + 1,
          updatedAt: now,
        };
      });
      if (activeCloudDbUrl) {
        sendRemoteCommand(
          activeCloudDbUrl,
          { cmd: 'TOGGLE_AUDIO', slotId },
          config.adminPasscode
        ).then((saved) => {
          if (saved && saved.updatedAt >= lastRemoteServerAtRef.current) {
            lastRemoteServerAtRef.current = saved.updatedAt;
            suppressBroadcastRef.current = true;
            setRemoteState((prev) => ({ ...prev, ...saved }));
            window.setTimeout(() => {
              suppressBroadcastRef.current = false;
            }, 0);
          }
        });
      }
    },
    [activeCloudDbUrl, config.adminPasscode]
  );

  const handleNotifyCueAudioEnded = useCallback(
    (slotId: string) => {
      const now = Date.now();
      lastRemoteServerAtRef.current = now;
      localRemoteMutationHoldUntilRef.current = now + 2600;
      setRemoteState((prev) =>
        prev.activeAudioSlotId === slotId
          ? { ...prev, activeAudioSlotId: null, audioAction: 'IDLE', updatedAt: now }
          : prev
      );
      if (activeCloudDbUrl) {
        sendRemoteCommand(
          activeCloudDbUrl,
          { cmd: 'AUDIO_ENDED', slotId },
          config.adminPasscode
        ).then((saved) => {
          if (saved && saved.updatedAt >= lastRemoteServerAtRef.current) {
            lastRemoteServerAtRef.current = saved.updatedAt;
            suppressBroadcastRef.current = true;
            setRemoteState((prev) => ({ ...prev, ...saved }));
            window.setTimeout(() => {
              suppressBroadcastRef.current = false;
            }, 0);
          }
        });
      }
    },
    [activeCloudDbUrl, config.adminPasscode]
  );

  const handleToggleCueCheckpoint = useCallback(
    (cueId: string) => {
      const now = Date.now();
      lastRemoteServerAtRef.current = now;
      localRemoteMutationHoldUntilRef.current = now + 2600;
      setRemoteState((prev) => {
        const set = new Set(prev.completedCueIds ?? []);
        if (set.has(cueId)) set.delete(cueId);
        else set.add(cueId);
        return { ...prev, completedCueIds: Array.from(set), updatedAt: now };
      });
      if (activeCloudDbUrl) {
        sendRemoteCommand(
          activeCloudDbUrl,
          { cmd: 'TOGGLE_CHECKPOINT', cueId },
          config.adminPasscode
        ).then((saved) => {
          if (saved && saved.updatedAt >= lastRemoteServerAtRef.current) {
            lastRemoteServerAtRef.current = saved.updatedAt;
            suppressBroadcastRef.current = true;
            setRemoteState((prev) => ({ ...prev, ...saved }));
            window.setTimeout(() => {
              suppressBroadcastRef.current = false;
            }, 0);
          }
        });
      }
    },
    [activeCloudDbUrl, config.adminPasscode]
  );

  const handleUploadCueAudio = useCallback(
    async (slotId: string, file: File, onProgress: (pct: number) => void) => {
      if (!activeCloudDbUrl) {
        showToast('서버 연동 주소가 설정되어 있지 않습니다.');
        return;
      }
      const res = await uploadCueAudioToCloud(
        activeCloudDbUrl,
        slotId,
        file,
        config.adminPasscode,
        onProgress
      );
      if (res.ok) {
        const refreshed = await fetchRemoteControlState(activeCloudDbUrl);
        if (refreshed) setAudioCatalog(refreshed.audioCatalog);
        showToast(`음원 [${file.name}]이 앱 서버에 업로드되어 모든 기기에서 재생 가능합니다!`);
      } else {
        showToast(res.error || '음원 업로드에 실패했습니다.');
      }
    },
    [activeCloudDbUrl, config.adminPasscode, showToast]
  );

  const handleDeleteCueAudio = useCallback(
    async (slotId: string) => {
      if (!activeCloudDbUrl) return;
      const ok = await deleteCueAudioInCloud(activeCloudDbUrl, slotId, config.adminPasscode);
      if (ok) {
        setAudioCatalog((prev) => {
          const next = { ...prev };
          delete next[slotId];
          return next;
        });
        showToast('해당 식순 음원이 서버에서 삭제되었습니다.');
      }
    },
    [activeCloudDbUrl, config.adminPasscode, showToast]
  );

  const handleSetJudgeScore = useCallback(
    (judgeId: string, teamId: string, categoryId: TalentCategoryId, score: number) => {
      setTalentState((prev) => {
        if (prev.votingLocked || prev.scores[judgeId]?.confirmed) return prev;
        const clamped = Math.max(15, Math.min(20, Math.round(score)));
        const existingSheet = prev.scores[judgeId] ?? {
          judgeId,
          teamScores: {},
          updatedAt: new Date().toISOString(),
        };
        const existingTeam = existingSheet.teamScores[teamId] ?? {};
        const nextSheet = {
          ...existingSheet,
          updatedAt: new Date().toISOString(),
          teamScores: {
            ...existingSheet.teamScores,
            [teamId]: {
              ...existingTeam,
              [categoryId]: clamped,
            },
          },
        };
        if (activeCloudDbUrl) {
          pushJudgeSheetToCloud(activeCloudDbUrl, judgeId, nextSheet);
        }
        return {
          ...prev,
          scores: {
            ...prev.scores,
            [judgeId]: nextSheet,
          },
        };
      });
    },
    [activeCloudDbUrl]
  );

  const handleConfirmJudgeFinal = useCallback(
    (judgeId: string) => {
      setTalentState((prev) => {
        const existingSheet = prev.scores[judgeId] ?? {
          judgeId,
          teamScores: {},
          updatedAt: new Date().toISOString(),
        };
        const nowIso = new Date().toISOString();
        const confirmedSheet = {
          ...existingSheet,
          confirmed: true,
          confirmedAt: nowIso,
          updatedAt: nowIso,
        };
        if (activeCloudDbUrl) {
          pushJudgeSheetToCloud(activeCloudDbUrl, judgeId, confirmedSheet);
        }
        return {
          ...prev,
          scores: {
            ...prev.scores,
            [judgeId]: confirmedSheet,
          },
        };
      });
      showToast('모든 공연 평가가 최종 확정·저장되어 단상 진행석으로 전송되었습니다!');
    },
    [activeCloudDbUrl, showToast]
  );

  // Clean 0-Entry Wipe for Live Briefing Podium Demo!
  const handleWipeCleanZeroData = useCallback(() => {
    setParticipants([]);
    setDisputes([]);
    setDeviceLockedUserId(null);
    setCurrentUser(null);
    setMyActiveAccountKey(null);
    setSecurityState(createInitialLoginSecurityState());
    setConfig((c) => ({ ...c, phaseMode: 'OPEN', officialMottoYearLabel: '신 44년' }));
    setMyLikedIds([]);
    if (activeCloudDbUrl) {
      clearAllParticipantsInCloud(activeCloudDbUrl, config.adminPasscode);
    }
    showToast('참여 데이터가 0건 백지 상태로 깨끗하게 비워졌습니다! 지금 시연을 시작하세요.');
  }, [activeCloudDbUrl, config.adminPasscode, showToast]);

  // Scenario Switching Handler
  const handleSelectScenario = (scenario: SampleScenarioId) => {
    if (scenario === 'HOME_LAUNCHER') {
      setScenarioScreen('LAUNCHER');
      return;
    }

    if (scenario === 'SCENARIO_REHEARSAL_SUBAPP') {
      setScenarioScreen('REHEARSAL');
      return;
    }

    setScenarioScreen('APP');

    switch (scenario) {
      case 'SCENARIO_LIVE_BRIEFING': {
        setRoleView('LIVE_BRIEFING');
        setBriefingStep('STEP_0_TITLE_COVER');
        setCurrentUser(null);
        setDeviceLockedUserId(null);
        setConfig((c) => ({
          ...c,
          phaseMode: 'OPEN',
          officialMottoYearLabel: '신 44년',
        }));
        break;
      }
      case 'SCENARIO_1_BEFORE_OPEN': {
        setRoleView('MEMBER');
        setCurrentUser(null);
        setConfig((c) => ({ ...c, phaseMode: 'BEFORE_OPEN', officialMottoYearLabel: '신 44년' }));
        break;
      }
      case 'SCENARIO_2_NEW_USER': {
        setRoleView('MEMBER');
        setCurrentUser(null);
        setDeviceLockedUserId(null);
        setLoginPrefill({ department: '청년회', name: '김신규', phoneLast4: '5555' });
        setConfig((c) => ({
          ...c,
          phaseMode: 'OPEN',
          officialMottoYearLabel: '신 44년',
          officialMottoAnswer: '사명완수의 해',
        }));
        break;
      }
      case 'SCENARIO_3_RETURNING_USER': {
        setRoleView('MEMBER');
        const hongId = makeParticipantId('홍길동', '1234');
        const hong = participants.find((p) => p.id === hongId) ?? null;
        if (hong) {
          handleAcquireAccountLease({
            accountKey: makeAccountKey('MEMBER', hong.id),
            roleType: 'MEMBER',
            displayName: hong.name,
            department: hong.department,
          });
        }
        setCurrentUser(hong);
        setConfig((c) => ({
          ...c,
          phaseMode: 'OPEN',
          officialMottoYearLabel: '신 44년',
          officialMottoAnswer: '사명완수의 해',
        }));
        break;
      }
      case 'SCENARIO_4_CLOSED_2300': {
        setRoleView('MEMBER');
        const yohanId = makeParticipantId('이요한', '0124');
        const yohan = participants.find((p) => p.id === yohanId) ?? null;
        setCurrentUser(yohan);
        setConfig((c) => ({
          ...c,
          phaseMode: 'ANNOUNCED',
          officialMottoYearLabel: '신 44년',
          officialMottoAnswer: '사명완수의 해',
        }));
        break;
      }
      case 'SCENARIO_5_JUDGE_MOBILE': {
        // Default to judge-4 (who is unconfirmed in sample data) so user can tap [내 심사 최종 확정] immediately!
        const targetJudge =
          talentState.judges.find((j) => !talentState.scores[j.id]?.confirmed) ??
          talentState.judges[0];
        if (targetJudge) {
          handleAcquireAccountLease({
            accountKey: makeAccountKey('JUDGE', targetJudge.id),
            roleType: 'JUDGE',
            displayName: targetJudge.name,
          });
          setActiveJudge(targetJudge);
        }
        setRoleView('JUDGE');
        break;
      }
      case 'SCENARIO_MC_STAGE': {
        handleAcquireAccountLease({
          accountKey: makeAccountKey('MC', 'MASTER'),
          roleType: 'MC',
          displayName: config.mcName || '사회자',
        });
        setRoleView('MC');
        break;
      }
      case 'SCENARIO_6_PASTOR_AWARD': {
        handleAcquireAccountLease({
          accountKey: makeAccountKey('PASTOR', 'MASTER'),
          roleType: 'PASTOR',
          displayName: config.pastorName || '강사님',
        });
        setRoleView('PASTOR');
        setConfig((c) => ({
          ...c,
          phaseMode: 'ANNOUNCED',
          officialMottoYearLabel: '신 44년',
          officialMottoAnswer: '사명완수의 해',
        }));
        break;
      }
      case 'SCENARIO_7_CONTROL_DESK': {
        setRoleView('CONTROL');
        setConfig((c) => ({
          ...c,
          officialMottoYearLabel: '신 44년',
          officialMottoAnswer: '사명완수의 해',
        }));
        break;
      }
      case 'SCENARIO_8_BROADCAST_PROJECTOR': {
        setRoleView('BROADCAST');
        handleUpdateRemoteState({ cueIndex: DEFAULT_LANTERN_WALL_CUE_INDEX });
        setConfig((c) => ({
          ...c,
          phaseMode: 'ANNOUNCED',
          officialMottoYearLabel: '신 44년',
          officialMottoAnswer: '사명완수의 해',
        }));
        break;
      }
    }
  };

  const handleResetAllSampleData = () => {
    const fresh = createInitialSampleParticipants();
    setParticipants(fresh);
    setDisputes([]);
    setTalentState(createInitialTalentState());
    setRemoteState(DEFAULT_REMOTE_STATE);
    setSecurityState(createInitialLoginSecurityState());
    setMyActiveAccountKey(null);
    setRevokedNotice(null);
    setDeviceLockedUserId(null);
    setCurrentUser(null);
    setConfig((prev) => ({
      ...DEFAULT_CONFIG,
      firebaseDbUrl: prev.firebaseDbUrl,
    }));
    showToast('샘플 성도 32명 · 심사 점수 · 접속 잠금이 초기 상태로 복원되었습니다!');
  };

  // Member Mutations
  const handleSaveMessage = (payload: {
    department: Department;
    name: string;
    phoneLast4: string;
    text: string;
    anonymous: boolean;
    theme: StickerThemeId;
    font: StickerFontId;
    rotation: number;
  }) => {
    const pid = makeParticipantId(payload.name, payload.phoneLast4);
    const nowIso = new Date().toISOString();

    setParticipants((prev) => {
      const idx = prev.findIndex((p) => p.id === pid);
      let savedRecord: ParticipantRecord;
      let nextList: ParticipantRecord[];

      if (idx !== -1) {
        if (prev[idx].message) return prev;
        savedRecord = {
          ...prev[idx],
          message: {
            text: payload.text,
            anonymous: payload.anonymous,
            theme: payload.theme,
            font: payload.font,
            rotation: payload.rotation,
            submittedAt: nowIso,
          },
        };
        const copy = [...prev];
        copy[idx] = savedRecord;
        nextList = copy;
      } else {
        savedRecord = {
          id: pid,
          department: payload.department,
          name: payload.name,
          normalizedName: payload.name,
          phoneLast4: payload.phoneLast4,
          createdAt: nowIso,
          message: {
            text: payload.text,
            anonymous: payload.anonymous,
            theme: payload.theme,
            font: payload.font,
            rotation: payload.rotation,
            submittedAt: nowIso,
          },
        };
        nextList = [savedRecord, ...prev];
      }

      setCurrentUser(savedRecord);
      if (activeCloudDbUrl) {
        pushParticipantToCloud(activeCloudDbUrl, savedRecord);
      }
      return nextList;
    });

    setDeviceLockedUserId(pid);
    showToast('올해의 한마디 등불이 최종 확정되어 등록되었습니다!');
  };

  const handleSaveMotto = (payload: {
    department: Department;
    name: string;
    phoneLast4: string;
    rawText: string;
  }) => {
    const pid = makeParticipantId(payload.name, payload.phoneLast4);
    const nowIso = new Date().toISOString();
    const cleanText = stripYearPrefix(payload.rawText);

    setParticipants((prev) => {
      const idx = prev.findIndex((p) => p.id === pid);
      let savedRecord: ParticipantRecord;
      let nextList: ParticipantRecord[];

      if (idx !== -1) {
        if (prev[idx].motto) return prev;
        savedRecord = {
          ...prev[idx],
          motto: {
            rawText: cleanText,
            normalizedText: cleanText,
            submittedAt: nowIso,
            likes: 0,
          },
        };
        const copy = [...prev];
        copy[idx] = savedRecord;
        nextList = copy;
      } else {
        savedRecord = {
          id: pid,
          department: payload.department,
          name: payload.name,
          normalizedName: payload.name,
          phoneLast4: payload.phoneLast4,
          createdAt: nowIso,
          motto: {
            rawText: cleanText,
            normalizedText: cleanText,
            submittedAt: nowIso,
            likes: 0,
          },
        };
        nextList = [savedRecord, ...prev];
      }

      setCurrentUser(savedRecord);
      if (activeCloudDbUrl) {
        pushParticipantToCloud(activeCloudDbUrl, savedRecord);
      }
      return nextList;
    });

    setDeviceLockedUserId(pid);
    showToast('예상 표어가 최종 확정되었습니다! 다른 성도님들의 표어에 공감을 눌러보세요.');
  };

  const handleToggleLikeMotto = (targetId: string) => {
    const already = myLikedIdsRef.current.has(targetId);
    const delta: 1 | -1 = already ? -1 : 1;
    setMyLikedIds((prev) =>
      already ? prev.filter((id) => id !== targetId) : [...prev, targetId]
    );
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== targetId || !p.motto) return p;
        const nextLikes = Math.max(0, (p.motto.likes || 0) + delta);
        return {
          ...p,
          motto: {
            ...p.motto,
            likedByMe: !already,
            likes: nextLikes,
          },
        };
      })
    );
    if (activeCloudDbUrl) {
      // Atomic server-side increment/decrement so concurrent hearts never overwrite each other!
      toggleMottoLikeInCloud(activeCloudDbUrl, targetId, delta);
    }
  };

  const handleUpdateMessageAdmin = (
    participantId: string,
    patch: { editedText?: string; hidden?: boolean; featured?: boolean }
  ) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== participantId || !p.message) return p;
        const updated = {
          ...p,
          message: {
            ...p.message,
            ...patch,
          },
        };
        if (activeCloudDbUrl) pushParticipantToCloud(activeCloudDbUrl, updated, config.adminPasscode);
        return updated;
      })
    );
    showToast('메시지 설정이 반영되었습니다.');
  };

  const handleTogglePastorField = (
    participantId: string,
    field: 'pastorStarred' | 'specialAwarded' | 'calledOnStage' | 'absentOnStage'
  ) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== participantId || !p.motto) return p;
        const updated = {
          ...p,
          motto: {
            ...p.motto,
            [field]: !p.motto[field],
          },
        };
        if (activeCloudDbUrl) pushParticipantToCloud(activeCloudDbUrl, updated, config.adminPasscode);
        return updated;
      })
    );
  };

  const handleMarkAbsentOnStage = (participantId: string, absent = true) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== participantId || !p.motto) return p;
        const updated = {
          ...p,
          motto: {
            ...p.motto,
            absentOnStage: absent,
          },
        };
        if (activeCloudDbUrl) pushParticipantToCloud(activeCloudDbUrl, updated, config.adminPasscode);
        return updated;
      })
    );
  };

  const handleClearAllAbsentOnStage = () => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (!p.motto?.absentOnStage) return p;
        const updated = {
          ...p,
          motto: {
            ...p.motto,
            absentOnStage: false,
          },
        };
        if (activeCloudDbUrl) pushParticipantToCloud(activeCloudDbUrl, updated, config.adminPasscode);
        return updated;
      })
    );
    showToast('현장 불참 처리 내역이 모두 원상복구되었습니다.');
  };

  const handleResetParticipantRecord = (participantId: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== participantId));
    if (currentUser?.id === participantId) setCurrentUser(null);
    if (deviceLockedUserId === participantId) setDeviceLockedUserId(null);
    if (activeCloudDbUrl) {
      deleteParticipantInCloud(activeCloudDbUrl, participantId, config.adminPasscode);
    }
    showToast('해당 성도님의 제출 기록이 초기화되어 다시 입력할 수 있습니다.');
  };

  // Clean Congregation Join URL for QR Codes (?join=1 skips DemoScenarioLauncher and hides developer bars!)
  // Automatically routes sanctuary QR scans through Cloudflare's Seoul (ICN) Edge CDN to avoid GitHub Pages IP throttling.
  const memberJoinQrUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const useEdgeOrigin =
      window.location.hostname.endsWith('github.io') &&
      activeCloudDbUrl === DEFAULT_CLOUD_SYNC_URL;
    const u = new URL(useEdgeOrigin ? `${DEFAULT_CLOUD_SYNC_URL}/` : window.location.href);
    u.search = '';
    u.searchParams.set('join', '1');
    if (activeCloudDbUrl && activeCloudDbUrl !== DEFAULT_CLOUD_SYNC_URL) {
      u.searchParams.set('db', activeCloudDbUrl);
    }
    return u.toString();
  }, [activeCloudDbUrl]);

  // Shared real MemberPortal element
  const renderMemberPortal = (overridePhase?: EventPhase, disableRoleShortcuts = false) => (
    <MemberPortal
      phase={overridePhase ?? effectivePhase}
      yearLabel={config.officialMottoYearLabel}
      participants={participants}
      judges={talentState.judges}
      currentUser={currentUser}
      deviceLockedUserId={deviceLockedUserId}
      isSampleMode={config.mode === 'SAMPLE' && !urlFlags.isCleanJoinUrl}
      cloudDbUrl={activeCloudDbUrl}
      staffRosterHashes={staffRosterHashes}
      mySessionToken={mySessionToken}
      securityState={securityState}
      revokedNotice={revokedNotice}
      onDismissRevokedNotice={() => setRevokedNotice(null)}
      onAcquireAccountLease={handleAcquireAccountLease}
      onRequestLoginTakeover={handleRequestLoginTakeover}
      loginPrefill={loginPrefill}
      onLoginSuccess={(record) => setCurrentUser(record)}
      onLogout={() => handleReleaseMyLeaseAndLogout(roleView === 'LIVE_BRIEFING' ? 'LIVE_BRIEFING' : 'MEMBER')}
      onSaveMessage={handleSaveMessage}
      onSaveMotto={handleSaveMotto}
      onToggleLikeMotto={handleToggleLikeMotto}
      onSubmitDispute={(payload) => {
        const newDispute: DisputeRequest = {
          id: `disp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ...payload,
          requestedAt: new Date().toISOString(),
          resolved: false,
        };
        setDisputes((prev) => [newDispute, ...prev]);
        if (activeCloudDbUrl) {
          submitDisputeToCloud(activeCloudDbUrl, newDispute);
        }
        showToast('관리자에게 확인 요청 메시지가 전송되었습니다.');
      }}
      onEnterRoleByShortcut={(role) => setRoleView(role)}
      onEnterJudge={(judge) => {
        setActiveJudge(judge);
        setRoleView('JUDGE');
      }}
      adminName={config.adminName || '정지남'}
      adminPasscode={config.adminPasscode}
      pastorName={config.pastorName || '강사님'}
      pastorPasscode={config.pastorPasscode}
      mcName={config.mcName || '사회자'}
      mcPasscode={config.mcPasscode || '2026'}
      disableRoleShortcuts={disableRoleShortcuts}
      initialStaffGateOpen={urlFlags.isStaffUrl}
      cloudSyncHealth={cloudSyncHealth}
      onRetryCloudSync={handleManualRetryCloudSync}
    />
  );

  const lazyFallback = (
    <div className="min-h-[60dvh] flex items-center justify-center text-sm font-bold text-[#03317b]">
      화면을 불러오는 중입니다...
    </div>
  );

  // Clean standalone Projector Window (?window=projector)
  if (urlFlags.windowMode === 'projector') {
    return (
      <Suspense fallback={lazyFallback}>
        <BroadcastProjectorView
          yearLabel={config.officialMottoYearLabel}
          officialAnswer={config.officialMottoAnswer}
          participants={participants}
          rankedEntries={rankedEntries}
          talentState={talentState}
          remoteState={remoteState}
          audioCatalog={audioCatalog}
          onNotifyCueAudioEnded={handleNotifyCueAudioEnded}
          onUpdateRemoteState={handleUpdateRemoteState}
          joinUrl={memberJoinQrUrl}
          cleanWindowMode
          isSampleMode={config.mode === 'SAMPLE'}
          isLiveAutoSchedule={config.phaseMode === 'AUTO'}
          effectivePhase={effectivePhase}
          onMarkAbsent={(id) => handleMarkAbsentOnStage(id, true)}
          onClearAllAbsent={handleClearAllAbsentOnStage}
          onExit={() => window.close()}
        />
      </Suspense>
    );
  }

  // Standalone Rehearsal Sub-App (?rehearsal=1)
  if (scenarioScreen === 'REHEARSAL') {
    return (
      <Suspense fallback={lazyFallback}>
        <RehearsalSubApp
          yearLabel={config.officialMottoYearLabel}
          onExitToMain={
            urlFlags.isRehearsalUrl ? undefined : () => setScenarioScreen('LAUNCHER')
          }
        />
      </Suspense>
    );
  }

  // Wireless-HDMI Live Congregation Briefing & Rehearsal Mode (NO award spoilers & NO admin jump!)
  if (scenarioScreen === 'APP' && roleView === 'LIVE_BRIEFING') {
    return (
      <>
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 bg-stone-900/95 text-amber-200 px-5 py-3 rounded-2xl shadow-2xl border border-amber-400/50 text-xs sm:text-sm font-extrabold max-w-[92vw] text-center"
          >
            ✨ {toastMsg}
          </div>
        )}
        <Suspense fallback={lazyFallback}>
          <LiveBriefingPresenterView
            step={briefingStep}
            onChangeStep={setBriefingStep}
            yearLabel={config.officialMottoYearLabel}
            participants={participants}
            joinQrUrl={memberJoinQrUrl}
            isCloudConnected={Boolean(activeCloudDbUrl)}
            onToggleLikeMotto={handleToggleLikeMotto}
            onWipeCleanZeroData={handleWipeCleanZeroData}
            onExitToLauncher={() => setScenarioScreen('LAUNCHER')}
            realMemberPortalNode={renderMemberPortal('OPEN', true)}
          />
        </Suspense>
      </>
    );
  }

  const hideDemoBar =
    config.mode !== 'SAMPLE' ||
    urlFlags.isCleanJoinUrl ||
    urlFlags.windowMode === 'control' ||
    (scenarioScreen === 'APP' && roleView === 'BROADCAST');

  const pendingTakeoverCount = disputes.filter((d) => !d.resolved).length;

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between">
      <div>
        {!hideDemoBar && (
          demoBarCollapsed ? (
            <div className="fixed bottom-2 right-2 z-50 pointer-events-none">
              <button
                type="button"
                onClick={() => setDemoBarCollapsed(false)}
                className="pointer-events-auto mc-compact-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#011c4a]/90 text-[#fbe8a6] text-[11px] font-extrabold shadow-lg border border-[#e2b040]/60 cursor-pointer opacity-80 hover:opacity-100"
              >
                <Sparkles className="w-3 h-3" />
                시연 메뉴
              </button>
            </div>
          ) : (
            <div className="sticky top-0 z-50">
              <div className="bg-[#011c4a] text-white border-b border-[#e2b040]/50 px-3 py-2 shadow-md">
                <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setScenarioScreen('LAUNCHER')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                        scenarioScreen === 'LAUNCHER'
                          ? 'brand-gold-badge'
                          : 'brand-gold-btn'
                      }`}
                    >
                      <Home className="w-3.5 h-3.5" />
                      시나리오 홈
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectScenario('SCENARIO_LIVE_BRIEFING')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-xs font-extrabold text-white cursor-pointer"
                    >
                      <Presentation className="w-3.5 h-3.5" />
                      성도 현장 시연 모드
                    </button>

                    <button
                      type="button"
                      onClick={handleResetAllSampleData}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-[#fbe8a6] border border-[#fbe8a6]/30 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      샘플 복원
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setScenarioScreen('APP');
                        setRoleView('CONTROL');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400 text-xs font-black cursor-pointer"
                    >
                      <Monitor className="w-3.5 h-3.5" />
                      방송실 조작창
                      {pendingTakeoverCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px]">
                          {pendingTakeoverCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScenarioScreen('APP');
                        setRoleView('BROADCAST');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-xs font-extrabold text-white cursor-pointer"
                    >
                      <Tv className="w-3.5 h-3.5" />
                      프로젝터 송출화면
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrOpen(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white border border-[#fbe8a6]/30 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#fbe8a6]" />
                      QR
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoBarCollapsed(true)}
                      aria-label="시연 상단바 접기"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-blue-200 cursor-pointer whitespace-nowrap"
                    >
                      <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                      바 숨김
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )
        )}

        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 bg-stone-900/95 text-amber-200 px-5 py-3 rounded-2xl shadow-2xl border border-amber-400/50 text-xs sm:text-sm font-extrabold max-w-[92vw] text-center"
          >
            ✨ {toastMsg}
          </div>
        )}

        <main>
          <Suspense fallback={lazyFallback}>
          {scenarioScreen === 'LAUNCHER' ? (
            <DemoScenarioLauncher
              participantCount={participants.length}
              officialAnswer={config.officialMottoAnswer}
              onSelectScenario={handleSelectScenario}
              onResetAllSampleData={handleResetAllSampleData}
              onOpenQr={() => setQrOpen(true)}
            />
          ) : roleView === 'BROADCAST' ? (
            <BroadcastProjectorView
              yearLabel={config.officialMottoYearLabel}
              officialAnswer={config.officialMottoAnswer}
              participants={participants}
              rankedEntries={rankedEntries}
              talentState={talentState}
              remoteState={remoteState}
              audioCatalog={audioCatalog}
              onNotifyCueAudioEnded={handleNotifyCueAudioEnded}
              onUpdateRemoteState={handleUpdateRemoteState}
              joinUrl={memberJoinQrUrl}
              isSampleMode={config.mode === 'SAMPLE'}
              isLiveAutoSchedule={config.phaseMode === 'AUTO'}
              effectivePhase={effectivePhase}
              onMarkAbsent={(id) => handleMarkAbsentOnStage(id, true)}
              onClearAllAbsent={handleClearAllAbsentOnStage}
              onExit={() => setScenarioScreen('LAUNCHER')}
            />
          ) : roleView === 'CONTROL' ? (
            <BroadcastControlDesk
              config={config}
              effectivePhase={effectivePhase}
              participants={participants}
              rankedEntries={rankedEntries}
              disputes={disputes}
              talentState={talentState}
              remoteState={remoteState}
              audioCatalog={audioCatalog}
              securityState={securityState}
              staffPinSet={staffPinSet}
              onSaveStaffRosterToCloud={handleSaveStaffRosterToCloud}
              onResetStaffPin={handleResetStaffPin}
              onToggleBackdrop={handleToggleBackdrop}
              onToggleUnderbed={handleToggleUnderbed}
              onToggleCueAudio={handleToggleCueAudio}
              onToggleCueCheckpoint={handleToggleCueCheckpoint}
              onUploadCueAudio={handleUploadCueAudio}
              onDeleteCueAudio={handleDeleteCueAudio}
              onNotifyCueAudioEnded={handleNotifyCueAudioEnded}
              onResolveLoginTakeover={handleResolveLoginTakeover}
              onClearAllLoginLeases={handleClearAllLoginLeases}
              onUpdateConfig={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
              onUpdateTalentState={(updater) =>
                setTalentState((prev) => {
                  const next = updater(prev);
                  if (next.votingLocked !== prev.votingLocked) {
                    handleUpdateRemoteState({ talentVotingLocked: next.votingLocked });
                  }
                  return next;
                })
              }
              onUpdateRemoteState={handleUpdateRemoteState}
              onTriggerRemoteAction={handleTriggerRemoteAction}
              onTogglePastorField={handleTogglePastorField}
              onUpdateMessageAdmin={handleUpdateMessageAdmin}
              onResetParticipantRecord={handleResetParticipantRecord}
              onResolveDispute={(disputeId, alsoReset) => {
                const target = disputes.find((d) => d.id === disputeId);
                setDisputes((prev) =>
                  prev.map((d) => (d.id === disputeId ? { ...d, resolved: true } : d))
                );
                if (activeCloudDbUrl) {
                  resolveDisputeInCloud(activeCloudDbUrl, disputeId, alsoReset, config.adminPasscode);
                }
                if (alsoReset && target) {
                  handleResetParticipantRecord(target.targetParticipantId);
                } else {
                  showToast('확인 요청을 처리 완료했습니다.');
                }
              }}
              onOpenLiveBriefing={() => handleSelectScenario('SCENARIO_LIVE_BRIEFING')}
              onOpenProjectorInline={() => setRoleView('BROADCAST')}
              onExit={
                urlFlags.windowMode === 'control'
                  ? undefined
                  : () => handleReleaseMyLeaseAndLogout('MEMBER')
              }
            />
          ) : roleView === 'JUDGE' && (activeJudge ?? talentState.judges[0]) ? (
            <JudgePortal
              judge={activeJudge ?? talentState.judges[0]}
              talentState={talentState}
              isSampleMode={config.mode === 'SAMPLE' && !urlFlags.isCleanJoinUrl}
              onSelectJudgeInSample={(j) => setActiveJudge(j)}
              onSetScore={handleSetJudgeScore}
              onConfirmJudgeFinal={handleConfirmJudgeFinal}
              onExit={() => handleReleaseMyLeaseAndLogout('MEMBER')}
            />
          ) : roleView === 'MC' ? (
            <McStageView
              mcName={config.mcName || '사회자'}
              talentState={talentState}
              completedCueIds={remoteState.completedCueIds}
              onExitRole={() => handleReleaseMyLeaseAndLogout('MEMBER')}
            />
          ) : roleView === 'PASTOR' ? (
            <PastorView
              yearLabel={config.officialMottoYearLabel}
              officialAnswer={config.officialMottoAnswer}
              rankedEntries={rankedEntries}
              talentState={talentState}
              awardCutoffCount={remoteState.awardCutoffCount || 3}
              empathyCutoffCount={remoteState.empathyCutoffCount || 3}
              onToggleCalledOnStage={(id) => handleTogglePastorField(id, 'calledOnStage')}
              onToggleAbsentOnStage={(id) => handleTogglePastorField(id, 'absentOnStage')}
              onToggleSpecialAward={(id) => handleTogglePastorField(id, 'specialAwarded')}
              onToggleStarred={(id) => handleTogglePastorField(id, 'pastorStarred')}
              onExitRole={() => handleReleaseMyLeaseAndLogout('MEMBER')}
            />
          ) : roleView === 'ADMIN' ? (
            <AdminPanel
              config={config}
              effectivePhase={effectivePhase}
              participants={participants}
              rankedEntries={rankedEntries}
              disputes={disputes}
              onUpdateConfig={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
              onUpdateMessageAdmin={handleUpdateMessageAdmin}
              onToggleStarredMotto={(id) => handleTogglePastorField(id, 'pastorStarred')}
              onResetParticipantRecord={handleResetParticipantRecord}
              onResolveDispute={(disputeId, alsoReset) => {
                const target = disputes.find((d) => d.id === disputeId);
                setDisputes((prev) =>
                  prev.map((d) => (d.id === disputeId ? { ...d, resolved: true } : d))
                );
                if (activeCloudDbUrl) {
                  resolveDisputeInCloud(activeCloudDbUrl, disputeId, alsoReset, config.adminPasscode);
                }
                if (alsoReset && target) {
                  handleResetParticipantRecord(target.targetParticipantId);
                }
              }}
              onExitRole={() => handleReleaseMyLeaseAndLogout('MEMBER')}
            />
          ) : (
            renderMemberPortal()
          )}
          </Suspense>
        </main>
      </div>

      {/* Subtle Bottom Footer with Accidental-Touch Guard (hidden admin links on congregation ?join=1!) */}
      {scenarioScreen === 'APP' && roleView === 'MEMBER' && (
        <footer className="pt-6 pb-8 px-4 text-center text-xs text-stone-400 space-y-2 mt-8">
          <p>신 43년 거제교회 시온의 밤 · 『하나 된 마음, 함께 날다』</p>
          {!urlFlags.isCleanJoinUrl && (
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => {
                if (footerGuardArmed === 'PASTOR') {
                  setFooterGuardArmed(null);
                  setPasscodeTarget('PASTOR');
                } else {
                  setFooterGuardArmed('PASTOR');
                  window.setTimeout(() => {
                    setFooterGuardArmed((cur) => (cur === 'PASTOR' ? null : cur));
                  }, 2500);
                }
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition cursor-pointer ${
                footerGuardArmed === 'PASTOR'
                  ? 'bg-amber-100 text-amber-900 font-extrabold ring-1 ring-amber-400'
                  : 'text-stone-400/80 hover:text-stone-600'
              }`}
            >
              <Mic className="w-3 h-3" />
              {footerGuardArmed === 'PASTOR' ? '한 번 더 눌러 강사님 뷰 열기' : '단상 뷰'}
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => {
                if (footerGuardArmed === 'MC') {
                  setFooterGuardArmed(null);
                  setPasscodeTarget('MC');
                } else {
                  setFooterGuardArmed('MC');
                  window.setTimeout(() => {
                    setFooterGuardArmed((cur) => (cur === 'MC' ? null : cur));
                  }, 2500);
                }
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition cursor-pointer ${
                footerGuardArmed === 'MC'
                  ? 'bg-amber-100 text-amber-900 font-extrabold ring-1 ring-amber-400'
                  : 'text-stone-400/80 hover:text-stone-600'
              }`}
            >
              {footerGuardArmed === 'MC' ? '한 번 더 눌러 사회자 뷰 열기' : '사회자 뷰'}
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => {
                if (footerGuardArmed === 'ADMIN') {
                  setFooterGuardArmed(null);
                  setPasscodeTarget('ADMIN');
                } else {
                  setFooterGuardArmed('ADMIN');
                  window.setTimeout(() => {
                    setFooterGuardArmed((cur) => (cur === 'ADMIN' ? null : cur));
                  }, 2500);
                }
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition cursor-pointer ${
                footerGuardArmed === 'ADMIN'
                  ? 'bg-amber-100 text-amber-900 font-extrabold ring-1 ring-amber-400'
                  : 'text-stone-400/80 hover:text-stone-600'
              }`}
            >
              <Lock className="w-3 h-3" />
              {footerGuardArmed === 'ADMIN' ? '한 번 더 눌러 방송실 조작창 열기' : '방송실·관리자'}
            </button>
          </div>
          )}
        </footer>
      )}

      {qrOpen && (
        <Suspense fallback={null}>
          <QrModal open={qrOpen} url={memberJoinQrUrl} onClose={() => setQrOpen(false)} />
        </Suspense>
      )}

      <PasscodeModal
        open={Boolean(passcodeTarget)}
        targetRole={passcodeTarget}
        expectedCode={
          passcodeTarget === 'ADMIN'
            ? config.adminPasscode
            : passcodeTarget === 'MC'
            ? config.mcPasscode || '2026'
            : config.pastorPasscode
        }
        expectedName={
          passcodeTarget === 'ADMIN'
            ? config.adminName
            : passcodeTarget === 'MC'
            ? config.mcName
            : config.pastorName
        }
        isSampleMode={config.mode === 'SAMPLE' && !urlFlags.isCleanJoinUrl}
        onClose={() => setPasscodeTarget(null)}
        onSuccess={() => {
          if (passcodeTarget === 'ADMIN') {
            handleAcquireAccountLease({
              accountKey: makeAccountKey('ADMIN', 'MASTER'),
              roleType: 'ADMIN',
              displayName: config.adminName || '정지남',
            });
            setRoleView('CONTROL');
            setScenarioScreen('APP');
          } else if (passcodeTarget === 'MC') {
            handleAcquireAccountLease({
              accountKey: makeAccountKey('MC', 'MASTER'),
              roleType: 'MC',
              displayName: config.mcName || '사회자',
            });
            setRoleView('MC');
            setScenarioScreen('APP');
          } else if (passcodeTarget === 'PASTOR') {
            handleAcquireAccountLease({
              accountKey: makeAccountKey('PASTOR', 'MASTER'),
              roleType: 'PASTOR',
              displayName: config.pastorName || '강사님',
            });
            setRoleView('PASTOR');
            setScenarioScreen('APP');
          }
          setPasscodeTarget(null);
        }}
      />
    </div>
  );
}
export default App;
