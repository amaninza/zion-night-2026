import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronUp,
  GraduationCap,
  Home,
  Lock,
  Mic,
  Monitor,
  QrCode,
  RotateCcw,
  Sparkles,
  Tv,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { BroadcastControlDesk } from './components/BroadcastControlDesk';
import { BroadcastProjectorView } from './components/BroadcastProjectorView';
import { DemoScenarioLauncher } from './components/DemoScenarioLauncher';
import { JudgePortal } from './components/JudgePortal';
import { MemberPortal } from './components/MemberPortal';
import { PasscodeModal } from './components/PasscodeModal';
import { PastorView } from './components/PastorView';
import { QrModal } from './components/QrModal';
import { RehearsalSubApp } from './components/RehearsalSubApp';
import { DEFAULT_LANTERN_WALL_CUE_INDEX } from './lib/broadcastCues';
import { createInitialSampleParticipants } from './lib/sampleData';
import { computeRankedMottos, makeParticipantId, stripYearPrefix } from './lib/scoring';
import { createInitialTalentState } from './lib/talentScoring';
import type {
  ActiveRoleView,
  AppConfig,
  BroadcastRemoteState,
  Department,
  DisputeRequest,
  EventPhase,
  JudgeAccount,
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
  TALENT: 'zion_night_2026_talent_v2',
  REMOTE: 'zion_night_2026_remote_v2',
};

const SYNC_CHANNEL_NAME = 'zion_night_2026_v2_bus';

const DEFAULT_CONFIG: AppConfig = {
  mode: 'SAMPLE',
  phaseMode: 'OPEN',
  officialMottoYearLabel: '신 44년',
  officialMottoAnswer: '사명완수의 해',
  adminName: '관리자',
  adminPasscode: '4344',
  pastorName: '강사님',
  pastorPasscode: '1231',
};

const DEFAULT_REMOTE_STATE: BroadcastRemoteState = {
  cueIndex: DEFAULT_LANTERN_WALL_CUE_INDEX, // 기본 시작 화면: 실시간 한마디 등불월!
  bgmVolume: 0.75,
  bgmDissolveMuted: false,
  awardCutoffCount: 3,
  empathyCutoffCount: 3,
  streamPaused: false,
  actionSeq: 0,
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
  windowMode: 'projector' | 'control' | null;
} {
  if (typeof window === 'undefined') {
    return { isRehearsalUrl: false, windowMode: null };
  }
  const params = new URLSearchParams(window.location.search);
  const isRehearsalUrl = params.get('rehearsal') === '1';
  const w = params.get('window');
  const windowMode = w === 'projector' || w === 'control' ? w : null;
  return { isRehearsalUrl, windowMode };
}

export function App() {
  const urlFlags = useMemo(() => getInitialUrlFlags(), []);

  const [config, setConfig] = useState<AppConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONFIG);
      return saved ? { ...DEFAULT_CONFIG, ...JSON.parse(saved) } : DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  });

  const [participants, setParticipants] = useState<ParticipantRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PARTICIPANTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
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

  const [deviceLockedUserId, setDeviceLockedUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.DEVICE_LOCK);
    } catch {
      return null;
    }
  });

  // BroadcastChannel for instantaneous (<5ms) Dual-Monitor Window Sync!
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
          setRemoteState((prev) => ({ ...prev, ...msg.payload }));
        } else if (msg.type === 'SYNC_TALENT' && msg.payload) {
          setTalentState(msg.payload);
        } else if (msg.type === 'SYNC_PARTICIPANTS' && Array.isArray(msg.payload)) {
          setParticipants(msg.payload);
        } else if (msg.type === 'SYNC_CONFIG' && msg.payload) {
          setConfig((prev) => ({ ...prev, ...msg.payload }));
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

  // Persist changes locally + broadcast to paired dual-monitor windows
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
      if (deviceLockedUserId) {
        localStorage.setItem(STORAGE_KEYS.DEVICE_LOCK, deviceLockedUserId);
      } else {
        localStorage.removeItem(STORAGE_KEYS.DEVICE_LOCK);
      }
    } catch {
      // ignore
    }
  }, [deviceLockedUserId]);

  // Fallback storage event listener across tabs/windows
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
            setRemoteState((prev) => ({ ...prev, ...parsed }));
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

  // Navigation & Scenario States
  const [scenarioScreen, setScenarioScreen] = useState<'LAUNCHER' | 'REHEARSAL' | 'APP'>(() => {
    if (urlFlags.isRehearsalUrl) return 'REHEARSAL';
    if (urlFlags.windowMode) return 'APP';
    return 'LAUNCHER';
  });

  const [roleView, setRoleView] = useState<ActiveRoleView>(() => {
    if (urlFlags.windowMode === 'projector') return 'BROADCAST';
    if (urlFlags.windowMode === 'control') return 'CONTROL';
    return 'MEMBER';
  });

  const [activeJudge, setActiveJudge] = useState<JudgeAccount | null>(() => null);
  const [footerGuardArmed, setFooterGuardArmed] = useState<'PASTOR' | 'ADMIN' | null>(null);
  const [currentUser, setCurrentUser] = useState<ParticipantRecord | null>(null);
  const [loginPrefill, setLoginPrefill] = useState<{
    department: Department;
    name: string;
    phoneLast4: string;
  } | null>(null);

  const [demoBarCollapsed, setDemoBarCollapsed] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [passcodeTarget, setPasscodeTarget] = useState<'ADMIN' | 'PASTOR' | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2800);
  };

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

  const handleUpdateRemoteState = useCallback((patch: Partial<BroadcastRemoteState>) => {
    setRemoteState((prev) => ({
      ...prev,
      ...patch,
      updatedAt: Date.now(),
    }));
  }, []);

  const handleTriggerRemoteAction = useCallback(
    (actionType: 'RESCUE_ABSENT' | 'RESET_ABSENT' | 'SIMULATE_LANTERN') => {
      setRemoteState((prev) => ({
        ...prev,
        actionType,
        actionSeq: (prev.actionSeq || 0) + 1,
        updatedAt: Date.now(),
      }));
    },
    []
  );

  const handleSetJudgeScore = useCallback(
    (judgeId: string, teamId: string, categoryId: TalentCategoryId, score: number) => {
      setTalentState((prev) => {
        if (prev.votingLocked) return prev;
        const clamped = Math.max(15, Math.min(20, Math.round(score)));
        const existingSheet = prev.scores[judgeId] ?? {
          judgeId,
          teamScores: {},
          updatedAt: new Date().toISOString(),
        };
        const existingTeam = existingSheet.teamScores[teamId] ?? {};
        return {
          ...prev,
          scores: {
            ...prev.scores,
            [judgeId]: {
              ...existingSheet,
              updatedAt: new Date().toISOString(),
              teamScores: {
                ...existingSheet.teamScores,
                [teamId]: {
                  ...existingTeam,
                  [categoryId]: clamped,
                },
              },
            },
          },
        };
      });
    },
    []
  );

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
          phaseMode: 'ANNOUNCED', // Even after official motto is announced, member sees NO ranking!
          officialMottoYearLabel: '신 44년',
          officialMottoAnswer: '사명완수의 해',
        }));
        break;
      }
      case 'SCENARIO_5_JUDGE_MOBILE': {
        const firstJudge = talentState.judges[0] ?? {
          id: 'judge-1',
          name: '심사위원1',
          phoneLast4: '1001',
          roleLabel: '심사위원장',
        };
        setActiveJudge(firstJudge);
        setRoleView('JUDGE');
        break;
      }
      case 'SCENARIO_6_PASTOR_AWARD': {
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
    setDeviceLockedUserId(null);
    setCurrentUser(null);
    setConfig(DEFAULT_CONFIG);
    showToast('모든 샘플 데이터·심사 점수·기기 잠금이 초기 상태로 리셋되었습니다!');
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
      if (idx !== -1) {
        if (prev[idx].message) return prev;
        const updated: ParticipantRecord = {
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
        setCurrentUser(updated);
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      } else {
        const created: ParticipantRecord = {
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
        setCurrentUser(created);
        return [created, ...prev];
      }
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
      if (idx !== -1) {
        if (prev[idx].motto) return prev;
        const updated: ParticipantRecord = {
          ...prev[idx],
          motto: {
            rawText: cleanText,
            normalizedText: cleanText,
            submittedAt: nowIso,
            likes: 0,
          },
        };
        setCurrentUser(updated);
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      } else {
        const created: ParticipantRecord = {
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
        setCurrentUser(created);
        return [created, ...prev];
      }
    });

    setDeviceLockedUserId(pid);
    showToast('예상 표어가 최종 확정되었습니다! 다른 성도님들의 표어에 공감을 눌러보세요.');
  };

  const handleToggleLikeMotto = (targetId: string) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== targetId || !p.motto) return p;
        const already = Boolean(p.motto.likedByMe);
        return {
          ...p,
          motto: {
            ...p.motto,
            likedByMe: !already,
            likes: Math.max(0, (p.motto.likes || 0) + (already ? -1 : 1)),
          },
        };
      })
    );
  };

  const handleUpdateMessageAdmin = (
    participantId: string,
    patch: { editedText?: string; hidden?: boolean; featured?: boolean }
  ) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== participantId || !p.message) return p;
        return {
          ...p,
          message: {
            ...p.message,
            ...patch,
          },
        };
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
        return {
          ...p,
          motto: {
            ...p.motto,
            [field]: !p.motto[field],
          },
        };
      })
    );
  };

  const handleMarkAbsentOnStage = (participantId: string, absent = true) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== participantId || !p.motto) return p;
        return {
          ...p,
          motto: {
            ...p.motto,
            absentOnStage: absent,
          },
        };
      })
    );
  };

  const handleClearAllAbsentOnStage = () => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (!p.motto?.absentOnStage) return p;
        return {
          ...p,
          motto: {
            ...p.motto,
            absentOnStage: false,
          },
        };
      })
    );
    showToast('현장 불참 처리 내역이 모두 원상복구되었습니다.');
  };

  const handleResetParticipantRecord = (participantId: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== participantId));
    if (currentUser?.id === participantId) setCurrentUser(null);
    if (deviceLockedUserId === participantId) setDeviceLockedUserId(null);
    showToast('해당 성도님의 제출 기록이 초기화되어 다시 입력할 수 있습니다.');
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  // Clean standalone Projector Window (?window=projector): ZERO demo bars or footers!
  if (urlFlags.windowMode === 'projector') {
    return (
      <BroadcastProjectorView
        yearLabel={config.officialMottoYearLabel}
        officialAnswer={config.officialMottoAnswer}
        participants={participants}
        rankedEntries={rankedEntries}
        talentState={talentState}
        remoteState={remoteState}
        onUpdateRemoteState={handleUpdateRemoteState}
        joinUrl={currentUrl}
        cleanWindowMode
        isSampleMode={config.mode === 'SAMPLE'}
        isLiveAutoSchedule={config.phaseMode === 'AUTO'}
        effectivePhase={effectivePhase}
        onMarkAbsent={(id) => handleMarkAbsentOnStage(id, true)}
        onClearAllAbsent={handleClearAllAbsentOnStage}
        onExit={() => window.close()}
      />
    );
  }

  // Standalone Rehearsal Sub-App (?rehearsal=1)
  if (scenarioScreen === 'REHEARSAL') {
    return (
      <RehearsalSubApp
        yearLabel={config.officialMottoYearLabel}
        onExitToMain={
          urlFlags.isRehearsalUrl ? undefined : () => setScenarioScreen('LAUNCHER')
        }
      />
    );
  }

  const hideDemoBar =
    config.mode !== 'SAMPLE' ||
    urlFlags.windowMode === 'control' ||
    (scenarioScreen === 'APP' && roleView === 'BROADCAST');

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between">
      <div>
        {/* Floating Demo Scenario Control Bar */}
        {!hideDemoBar && (
          <div className="sticky top-0 z-50">
            {demoBarCollapsed ? (
              <div className="flex justify-end p-2 pointer-events-none">
                <button
                  type="button"
                  onClick={() => setDemoBarCollapsed(false)}
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#011c4a]/95 text-[#fbe8a6] text-xs font-extrabold shadow-lg border border-[#e2b040]/60 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  시연 메뉴 열기
                </button>
              </div>
            ) : (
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
                      onClick={() => setScenarioScreen('REHEARSAL')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-xs font-extrabold text-white cursor-pointer"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      리허설 서브앱
                    </button>

                    <button
                      type="button"
                      onClick={handleResetAllSampleData}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-[#fbe8a6] border border-[#fbe8a6]/30 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      샘플 리셋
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
            )}
          </div>
        )}

        {/* Toast Feedback */}
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 bg-stone-900/95 text-amber-200 px-5 py-3 rounded-2xl shadow-2xl border border-amber-400/50 text-xs sm:text-sm font-extrabold max-w-[92vw] text-center"
          >
            ✨ {toastMsg}
          </div>
        )}

        {/* Main Content Area */}
        <main>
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
              onUpdateRemoteState={handleUpdateRemoteState}
              joinUrl={currentUrl}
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
              onUpdateConfig={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
              onUpdateTalentState={setTalentState}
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
                if (alsoReset && target) {
                  handleResetParticipantRecord(target.targetParticipantId);
                }
              }}
              onOpenRehearsal={() => setScenarioScreen('REHEARSAL')}
              onOpenProjectorInline={() => setRoleView('BROADCAST')}
              onExit={
                urlFlags.windowMode === 'control'
                  ? undefined
                  : () => setRoleView('MEMBER')
              }
            />
          ) : roleView === 'JUDGE' && (activeJudge ?? talentState.judges[0]) ? (
            <JudgePortal
              judge={activeJudge ?? talentState.judges[0]}
              talentState={talentState}
              isSampleMode={config.mode === 'SAMPLE'}
              onSelectJudgeInSample={(j) => setActiveJudge(j)}
              onSetScore={handleSetJudgeScore}
              onExit={() => setRoleView('MEMBER')}
            />
          ) : roleView === 'PASTOR' ? (
            <PastorView
              yearLabel={config.officialMottoYearLabel}
              officialAnswer={config.officialMottoAnswer}
              rankedEntries={rankedEntries}
              onToggleCalledOnStage={(id) => handleTogglePastorField(id, 'calledOnStage')}
              onToggleAbsentOnStage={(id) => handleTogglePastorField(id, 'absentOnStage')}
              onToggleSpecialAward={(id) => handleTogglePastorField(id, 'specialAwarded')}
              onToggleStarred={(id) => handleTogglePastorField(id, 'pastorStarred')}
              onExitRole={() => setRoleView('MEMBER')}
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
                if (alsoReset && target) {
                  handleResetParticipantRecord(target.targetParticipantId);
                }
              }}
              onExitRole={() => setRoleView('MEMBER')}
            />
          ) : (
            <MemberPortal
              phase={effectivePhase}
              yearLabel={config.officialMottoYearLabel}
              participants={participants}
              judges={talentState.judges}
              currentUser={currentUser}
              deviceLockedUserId={deviceLockedUserId}
              isSampleMode={config.mode === 'SAMPLE'}
              loginPrefill={loginPrefill}
              onLoginSuccess={(record) => setCurrentUser(record)}
              onLogout={() => {
                setCurrentUser(null);
                setLoginPrefill(null);
              }}
              onSaveMessage={handleSaveMessage}
              onSaveMotto={handleSaveMotto}
              onToggleLikeMotto={handleToggleLikeMotto}
              onSubmitDispute={(payload) => {
                setDisputes((prev) => [
                  {
                    id: `disp-${Date.now()}`,
                    ...payload,
                    requestedAt: new Date().toISOString(),
                    resolved: false,
                  },
                  ...prev,
                ]);
              }}
              onEnterRoleByShortcut={(role) => setRoleView(role)}
              onEnterJudge={(judge) => {
                setActiveJudge(judge);
                setRoleView('JUDGE');
              }}
              adminName={config.adminName || '관리자'}
              adminPasscode={config.adminPasscode}
              pastorName={config.pastorName || '강사님'}
              pastorPasscode={config.pastorPasscode}
            />
          )}
        </main>
      </div>

      {/* Subtle Bottom Footer with Accidental-Touch Guard */}
      {scenarioScreen === 'APP' && roleView === 'MEMBER' && (
        <footer className="pt-6 pb-8 px-4 text-center text-xs text-stone-400 space-y-2 mt-8">
          <p>신 43년 거제교회 시온의 밤 · 『하나 된 마음, 함께 날다』</p>
          <div className="flex items-center justify-center gap-3">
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
              {footerGuardArmed === 'PASTOR' ? '한 번 더 눌러 단상 뷰 열기' : '단상 뷰'}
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
        </footer>
      )}

      {/* QR Code Modal */}
      <QrModal open={qrOpen} url={currentUrl} onClose={() => setQrOpen(false)} />

      {/* Passcode Role Modal */}
      <PasscodeModal
        open={Boolean(passcodeTarget)}
        targetRole={passcodeTarget}
        expectedCode={
          passcodeTarget === 'ADMIN' ? config.adminPasscode : config.pastorPasscode
        }
        isSampleMode={config.mode === 'SAMPLE'}
        onClose={() => setPasscodeTarget(null)}
        onSuccess={() => {
          if (passcodeTarget === 'ADMIN') {
            setRoleView('CONTROL');
            setScenarioScreen('APP');
          } else if (passcodeTarget === 'PASTOR') {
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
