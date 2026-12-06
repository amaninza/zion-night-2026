import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronUp,
  Home,
  Lock,
  Mic,
  QrCode,
  RotateCcw,
  Sparkles,
  Tv,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { BroadcastProjectorView } from './components/BroadcastProjectorView';
import { DemoScenarioLauncher } from './components/DemoScenarioLauncher';
import { MemberPortal } from './components/MemberPortal';
import { PasscodeModal } from './components/PasscodeModal';
import { PastorView } from './components/PastorView';
import { QrModal } from './components/QrModal';
import { createInitialSampleParticipants } from './lib/sampleData';
import { computeRankedMottos, makeParticipantId, stripYearPrefix } from './lib/scoring';
import type {
  ActiveRoleView,
  AppConfig,
  Department,
  DisputeRequest,
  EventPhase,
  ParticipantRecord,
  SampleScenarioId,
  StickerFontId,
  StickerThemeId,
} from './lib/types';

const STORAGE_KEYS = {
  PARTICIPANTS: 'zion_night_2026_participants_v4',
  CONFIG: 'zion_night_2026_config_v4',
  DEVICE_LOCK: 'zion_night_2026_device_lock_v4',
  DISPUTES: 'zion_night_2026_disputes_v4',
};

const DEFAULT_CONFIG: AppConfig = {
  mode: 'SAMPLE',
  phaseMode: 'OPEN',
  officialMottoYearLabel: '신 44년', // 다가올 새해 표어 맞추기 표기 기본값: '신 44년' (샘플 정답 데이터만 '사명완수의 해' 예시 활용)
  officialMottoAnswer: '사명완수의 해',
  adminName: '관리자',
  adminPasscode: '4344',
  pastorName: '강사님',
  pastorPasscode: '1231',
};

function computeRealTimePhase(): EventPhase {
  const now = new Date();
  const openTime = new Date('2026-12-31T18:00:00+09:00');
  const closeTime = new Date('2026-12-31T23:55:00+09:00');

  if (now < openTime) return 'BEFORE_OPEN';
  if (now <= closeTime) return 'OPEN';
  return 'CLOSED_WAITING';
}

export function App() {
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

  const [deviceLockedUserId, setDeviceLockedUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.DEVICE_LOCK);
    } catch {
      return null;
    }
  });

  // Persist changes locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PARTICIPANTS, JSON.stringify(participants));
    } catch {
      // ignore
    }
  }, [participants]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(config));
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
      if (deviceLockedUserId) {
        localStorage.setItem(STORAGE_KEYS.DEVICE_LOCK, deviceLockedUserId);
      } else {
        localStorage.removeItem(STORAGE_KEYS.DEVICE_LOCK);
      }
    } catch {
      // ignore
    }
  }, [deviceLockedUserId]);

  // Cross-Tab / Dual-Monitor Real-Time Sync (PastorView window <-> Fullscreen Projector window!)
  useEffect(() => {
    const onStorageSync = (e: StorageEvent) => {
      if (!e.newValue) return;
      try {
        if (e.key === STORAGE_KEYS.PARTICIPANTS) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setParticipants(parsed);
        } else if (e.key === STORAGE_KEYS.CONFIG) {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') {
            setConfig((prev) => ({ ...prev, ...parsed }));
          }
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('storage', onStorageSync);
    return () => window.removeEventListener('storage', onStorageSync);
  }, []);

  // Navigation & Scenario States
  const [scenarioScreen, setScenarioScreen] = useState<'LAUNCHER' | 'APP'>('LAUNCHER');
  const [roleView, setRoleView] = useState<ActiveRoleView>('MEMBER');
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

  // Real-time 1-second phase watcher so 18:00:00 OPEN and 23:55:00 CLOSE trigger automatically!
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

  // Scenario Switching Handler for Pastor Report Demo
  const handleSelectScenario = (scenario: SampleScenarioId) => {
    if (scenario === 'HOME_LAUNCHER') {
      setScenarioScreen('LAUNCHER');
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
        setDeviceLockedUserId(null); // Clear lock so presenter can freely submit!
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
      case 'SCENARIO_4_UNREGISTERED_BLOCKED': {
        setRoleView('MEMBER');
        setCurrentUser(null);
        setLoginPrefill({ department: '장년회', name: '박미참', phoneLast4: '9999' });
        setConfig((c) => ({
          ...c,
          phaseMode: 'ANNOUNCED',
          officialMottoYearLabel: '신 44년',
          officialMottoAnswer: '사명완수의 해',
        }));
        break;
      }
      case 'SCENARIO_5_RANKING_RESULT': {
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
      case 'SCENARIO_7_ADMIN_BANNER': {
        setRoleView('ADMIN');
        setConfig((c) => ({
          ...c,
          officialMottoYearLabel: '신 44년',
          officialMottoAnswer: '사명완수의 해',
        }));
        break;
      }
      case 'SCENARIO_8_BROADCAST_PROJECTOR': {
        setRoleView('BROADCAST');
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
    setDeviceLockedUserId(null);
    setCurrentUser(null);
    setConfig(DEFAULT_CONFIG);
    showToast('샘플 입력 내역과 기기 잠금이 초기 상태로 깔끔하게 리셋되었습니다!');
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
        if (prev[idx].message) return prev; // Irreversible 1-time guard!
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
    showToast('올해의 한마디가 최종 확정되어 스티커 캔버스에 등록되었습니다!');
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
        if (prev[idx].motto) return prev; // Irreversible 1-time guard!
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
    showToast('예상 표어가 최종 확정되었습니다! 성도님들의 예상 표어를 구경해 보세요.');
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

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between">
      <div>
        {/* Floating Demo Scenario Control Bar (Auto-hidden in Broadcast Projector stage!) */}
        {config.mode === 'SAMPLE' && !(scenarioScreen === 'APP' && roleView === 'BROADCAST') && (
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
                      첫 샘플 홈 (시나리오 선택)
                    </button>

                    <button
                      type="button"
                      onClick={handleResetAllSampleData}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-[#fbe8a6] border border-[#fbe8a6]/30 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      샘플 입력 리셋
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setConfig((c) => ({
                          ...c,
                          officialMottoYearLabel:
                            c.officialMottoYearLabel === '신 43년' ? '신 44년' : '신 43년',
                        }))
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-blue-100 border border-white/15 cursor-pointer"
                    >
                      표기 전환: 현재 [{config.officialMottoYearLabel}]
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setScenarioScreen('APP');
                        setRoleView('BROADCAST');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-xs font-extrabold text-white cursor-pointer"
                    >
                      <Tv className="w-3.5 h-3.5" />
                      프로젝터 방송화면 (← → 키보드)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrOpen(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white border border-[#fbe8a6]/30 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#fbe8a6]" />
                      QR코드
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoBarCollapsed(true)}
                      aria-label="시연 상단바 접기"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-blue-200 cursor-pointer whitespace-nowrap"
                    >
                      <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                      바 숨기기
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
              joinUrl={currentUrl}
              isSampleMode={config.mode === 'SAMPLE'}
              isLiveAutoSchedule={config.phaseMode === 'AUTO'}
              effectivePhase={effectivePhase}
              onMarkAbsent={(id) => handleMarkAbsentOnStage(id, true)}
              onClearAllAbsent={handleClearAllAbsentOnStage}
              onExit={() => setScenarioScreen('LAUNCHER')}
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
              officialAnswer={config.officialMottoAnswer}
              participants={participants}
              rankedEntries={rankedEntries}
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
              adminName={config.adminName || '관리자'}
              adminPasscode={config.adminPasscode}
              pastorName={config.pastorName || '강사님'}
              pastorPasscode={config.pastorPasscode}
            />
          )}
        </main>
      </div>

      {/* Subtle Bottom Footer with Accidental-Touch Guard (스침 오터치 방지 2단계 진입) */}
      {scenarioScreen === 'APP' && roleView === 'MEMBER' && (
        <footer
          className={`pt-6 px-4 text-center text-xs text-stone-400 space-y-2 mt-8 ${
            effectivePhase === 'ANNOUNCED' && currentUser ? 'pb-28' : 'pb-6'
          }`}
        >
          <p>신 43년 거제교회 시온의 밤 · 성도 소통 공간</p>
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
              {footerGuardArmed === 'ADMIN' ? '한 번 더 눌러 관리자 열기' : '관리자'}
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
          if (passcodeTarget) {
            setRoleView(passcodeTarget);
            setScenarioScreen('APP');
          }
          setPasscodeTarget(null);
        }}
      />
    </div>
  );
}
export default App;
