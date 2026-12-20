import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GraduationCap,
  Heart,
  Image as ImageIcon,
  Lock,
  LogOut,
  Monitor,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  Trophy,
  Unlock,
  Upload,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  buildBroadcastCueDeck,
  computeLiveMottoPools,
  DEFAULT_LANTERN_WALL_CUE_INDEX,
} from '../lib/broadcastCues';
import {
  EVENT_SHOW_CUE_ITEMS,
  OneShotFadeAudioEngine,
} from '../lib/showCueSheet';
import {
  computeTalentAwards,
  GRAND_AWARD_TITLE,
  isJudgeSheetComplete,
  MOTTO_EMPATHY_TITLE,
  MOTTO_PROPHET_TITLE,
  TALENT_CATEGORY_AWARDS,
} from '../lib/talentScoring';
import {
  DEPARTMENTS,
  type AppConfig,
  type BroadcastRemoteState,
  type CueAudioMeta,
  type Department,
  type DisputeRequest,
  type EventPhase,
  type LoginSecurityState,
  type ParticipantRecord,
  type RankedMottoEntry,
  type TalentCategoryId,
  type TalentState,
} from '../lib/types';
import { AdminPanel } from './AdminPanel';

interface BroadcastControlDeskProps {
  config: AppConfig;
  effectivePhase: EventPhase;
  participants: ParticipantRecord[];
  rankedEntries: RankedMottoEntry[];
  disputes: DisputeRequest[];
  talentState: TalentState;
  remoteState: BroadcastRemoteState;
  audioCatalog?: Record<string, CueAudioMeta>;
  securityState: LoginSecurityState;
  staffPinSet?: Record<string, boolean>;
  onSaveStaffRosterToCloud?: () => Promise<void> | void;
  onResetStaffPin?: (accountKey: string, label: string) => Promise<void> | void;
  onToggleBackdrop?: () => void;
  onToggleUnderbed?: () => void;
  onToggleCueAudio?: (slotId: string) => void;
  onToggleCueCheckpoint?: (cueId: string) => void;
  onUploadCueAudio?: (
    slotId: string,
    file: File,
    onProgress: (pct: number) => void
  ) => Promise<void>;
  onDeleteCueAudio?: (slotId: string) => Promise<void>;
  onNotifyCueAudioEnded?: (slotId: string) => void;
  onResolveLoginTakeover: (requestId: string, approve: boolean) => void;
  onClearAllLoginLeases: () => void;
  onUpdateConfig: (patch: Partial<AppConfig>) => void;
  onUpdateTalentState: (updater: (prev: TalentState) => TalentState) => void;
  onUpdateRemoteState: (patch: Partial<BroadcastRemoteState>) => void;
  onTriggerRemoteAction: (action: 'RESCUE_ABSENT' | 'RESET_ABSENT' | 'SIMULATE_LANTERN') => void;
  onTogglePastorField: (
    participantId: string,
    field: 'pastorStarred' | 'specialAwarded' | 'calledOnStage' | 'absentOnStage'
  ) => void;
  onUpdateMessageAdmin: (
    participantId: string,
    patch: { editedText?: string; hidden?: boolean; featured?: boolean }
  ) => void;
  onResetParticipantRecord: (participantId: string) => void;
  onResolveDispute: (disputeId: string, alsoReset: boolean) => void;
  onOpenLiveBriefing?: () => void;
  onOpenProjectorInline?: () => void;
  onExit?: () => void;
}

type DeskTab = 'SHOW_CUE_DECK' | 'TALENT_JUDGE' | 'MOTTO_AWARD' | 'BANNER_ADMIN';

export const BroadcastControlDesk: React.FC<BroadcastControlDeskProps> = ({
  config,
  effectivePhase,
  participants,
  rankedEntries,
  disputes,
  talentState,
  remoteState,
  audioCatalog = {},
  staffPinSet = {},
  onSaveStaffRosterToCloud,
  onResetStaffPin,
  onToggleBackdrop,
  onToggleUnderbed,
  onToggleCueAudio,
  onToggleCueCheckpoint,
  onUploadCueAudio,
  onDeleteCueAudio,
  onNotifyCueAudioEnded,
  onUpdateConfig,
  onUpdateTalentState,
  onUpdateRemoteState,
  onTriggerRemoteAction,
  onTogglePastorField,
  onUpdateMessageAdmin,
  onResetParticipantRecord,
  onResolveDispute,
  onOpenLiveBriefing,
  onOpenProjectorInline,
  onExit,
}) => {
  const [activeTab, setActiveTab] = useState<DeskTab>('SHOW_CUE_DECK');
  const [mottoDraft, setMottoDraft] = useState(config.officialMottoAnswer);
  const [savingRoster, setSavingRoster] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<{ slotId: string; pct: number } | null>(null);
  const [localAudioOutput, setLocalAudioOutput] = useState(false);
  const [fadingSlotId, setFadingSlotId] = useState<string | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const localEngineRef = useRef<OneShotFadeAudioEngine | null>(null);
  const lastLocalAudioSeqRef = useRef<number>(remoteState.audioActionSeq ?? 0);

  // Optional local audio monitoring/output on this device (OFF by default on remote phones so broadcast PC plays!)
  useEffect(() => {
    const engine = new OneShotFadeAudioEngine();
    localEngineRef.current = engine;
    return () => {
      engine.dispose();
      localEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    localEngineRef.current?.setOnEnded((finishedSlot) => {
      onNotifyCueAudioEnded?.(finishedSlot);
    });
  }, [onNotifyCueAudioEnded]);

  const audioDucked = Boolean(remoteState.audioDucked);

  useEffect(() => {
    localEngineRef.current?.setVolume(remoteState.bgmDissolveMuted ? 0 : remoteState.bgmVolume ?? 0.85);
  }, [remoteState.bgmVolume, remoteState.bgmDissolveMuted]);

  useEffect(() => {
    localEngineRef.current?.setDucked(audioDucked, 1100);
  }, [audioDucked]);

  useEffect(() => {
    if (!localAudioOutput) {
      localEngineRef.current?.fadeOutAndStop(300);
      return;
    }
    const seq = remoteState.audioActionSeq ?? 0;
    if (seq === lastLocalAudioSeqRef.current) return;
    lastLocalAudioSeqRef.current = seq;
    const engine = localEngineRef.current;
    if (!engine) return;

    if (remoteState.audioAction === 'FADE_STOP' || !remoteState.activeAudioSlotId) {
      engine.fadeOutAndStop(1600);
      return;
    }
    if (remoteState.audioAction === 'PLAY' && remoteState.activeAudioSlotId) {
      const meta = audioCatalog[remoteState.activeAudioSlotId];
      if (meta?.url) {
        engine.playOneShot(
          remoteState.activeAudioSlotId,
          meta.url,
          remoteState.bgmDissolveMuted ? 0 : remoteState.bgmVolume ?? 0.85,
          audioDucked
        );
      }
    }
  }, [
    localAudioOutput,
    remoteState.audioActionSeq,
    remoteState.audioAction,
    remoteState.activeAudioSlotId,
    audioCatalog,
    remoteState.bgmVolume,
    remoteState.bgmDissolveMuted,
    audioDucked,
  ]);

  const completedSet = useMemo(
    () => new Set(remoteState.completedCueIds ?? []),
    [remoteState.completedCueIds]
  );
  const backdropOn = Boolean(remoteState.backdropOverlayOn);
  const activeAudioSlotId =
    remoteState.audioAction === 'PLAY' ? (remoteState.activeAudioSlotId ?? null) : null;
  const activeCueItemForAudio = useMemo(
    () => EVENT_SHOW_CUE_ITEMS.find((c) => c.audioSlotId === activeAudioSlotId) ?? null,
    [activeAudioSlotId]
  );

  const handleClickCueAudio = (slotId: string) => {
    if (!onToggleCueAudio) return;
    if (activeAudioSlotId === slotId) {
      setFadingSlotId(slotId);
      window.setTimeout(() => {
        setFadingSlotId((cur) => (cur === slotId ? null : cur));
      }, 1650);
    }
    onToggleCueAudio(slotId);
  };

  const awardCutoffCount = remoteState.awardCutoffCount || 3;
  const empathyCutoffCount = remoteState.empathyCutoffCount || 3;

  const openDisputes = useMemo(
    () => disputes.filter((d) => !d.resolved),
    [disputes]
  );

  const talentAwards = useMemo(() => computeTalentAwards(talentState), [talentState]);
  const activeTeams = useMemo(
    () => [...talentState.teams].filter((t) => t.active).sort((a, b) => a.order - b.order),
    [talentState.teams]
  );
  const activeCategories = useMemo(() => {
    const k = Math.max(1, Math.min(TALENT_CATEGORY_AWARDS.length, Math.max(1, activeTeams.length - 1)));
    return TALENT_CATEGORY_AWARDS.slice(0, k);
  }, [activeTeams.length]);

  const { eligibleMain, eligibleEmpathy } = useMemo(
    () => computeLiveMottoPools(rankedEntries, new Set(), awardCutoffCount),
    [rankedEntries, awardCutoffCount]
  );

  const cueDeck = useMemo(
    () =>
      buildBroadcastCueDeck({
        yearLabel: config.officialMottoYearLabel,
        officialAnswer: config.officialMottoAnswer,
        talentAwards,
        eligibleMain,
        eligibleEmpathy,
        awardCutoffCount,
        empathyCutoffCount,
      }),
    [
      config.officialMottoYearLabel,
      config.officialMottoAnswer,
      talentAwards,
      eligibleMain,
      eligibleEmpathy,
      awardCutoffCount,
      empathyCutoffCount,
    ]
  );

  const safeCueIdx = Math.min(Math.max(0, remoteState.cueIndex), cueDeck.length - 1);
  const currentCue = cueDeck[safeCueIdx];
  const nextCue = safeCueIdx + 1 < cueDeck.length ? cueDeck[safeCueIdx + 1] : null;

  const openProjectorPopupWindow = () => {
    const u = new URL(window.location.href);
    u.search = '?window=projector';
    window.open(
      u.toString(),
      'zion_projector_window',
      'popup=yes,width=1366,height=768,menubar=no,toolbar=no,location=no,status=no'
    );
  };

  const jumpToCueType = (type: string) => {
    const idx = cueDeck.findIndex((c) => c.type === type);
    if (idx !== -1) {
      onUpdateRemoteState({ cueIndex: idx });
    }
  };

  const deskTabs: { id: DeskTab; label: string }[] = [
    { id: 'SHOW_CUE_DECK', label: '🎛️ 1. 실시간 식순 · 음악 · 배경 리모컨' },
    { id: 'TALENT_JUDGE', label: '🎭 2. 장기자랑 심사 & 계정·비번' },
    { id: 'MOTTO_AWARD', label: '🔮 3. 공식 표어 입력 & 수상·불참' },
    { id: 'BANNER_ADMIN', label: '🎨 4. 현수막 · 데이터 관리' },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#0b1326] text-slate-100 pb-16">
      {/* Top Studio Masthead */}
      <header className="bg-[#050b18] border-b border-[#e5b446]/35 px-4 sm:px-6 py-3.5 sticky top-0 z-40 shadow-xl">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-black tracking-wider">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              BROADCAST MASTER DESK
            </span>
            <h1 className="text-base sm:text-lg font-black text-[#fde9a7]">
              방송실 듀얼모니터 통합 송출 조작창
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={openProjectorPopupWindow}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl brand-gold-btn text-xs sm:text-sm font-black cursor-pointer shadow-lg"
            >
              <Monitor className="w-4 h-4" />
              송출 전용 새 창 열기 (듀얼모니터 프로젝터용)
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            {onOpenProjectorInline && (
              <button
                type="button"
                onClick={onOpenProjectorInline}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold text-blue-100 border border-white/15 cursor-pointer"
              >
                현재 창에서 송출화면 보기
              </button>
            )}

            {onOpenLiveBriefing && (
              <button
                type="button"
                onClick={onOpenLiveBriefing}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-700/80 hover:bg-emerald-600 text-xs font-extrabold text-white cursor-pointer"
              >
                <GraduationCap className="w-4 h-4" />
                단상 성도 현장 시연 모드
              </button>
            )}

            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/8 hover:bg-rose-600/60 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                로그아웃
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-6">
        {/* ===================================================================
            URGENT MEMBER DISPUTE BANNER ("내가 쓰지 않았는데 이미 써져 있어요!")
           =================================================================== */}
        {openDisputes.length > 0 && (
          <section
            role="alert"
            className="bg-amber-950/90 border-2 border-amber-400 rounded-3xl p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-amber-200 font-black text-base sm:text-lg">
                <ShieldAlert className="w-6 h-6 text-amber-400 shrink-0 animate-bounce" />
                <span>
                  🚨 성도 미작성 · 대리입력 확인 요청 ({openDisputes.length}건)
                </span>
              </div>
              <span className="text-xs text-amber-200/85 font-semibold">
                본인 확인 후 [기록 초기화]를 누르시면 해당 성도님이 새로 작성하실 수 있습니다.
              </span>
            </div>

            <div className="space-y-2">
              {openDisputes.map((d) => (
                <div
                  key={d.id}
                  className="bg-[#0b152d] border border-amber-400/45 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                        {d.department}
                      </span>
                      <strong className="text-base font-black text-white">
                        {d.name} (뒷자리 {d.phoneLast4})
                      </strong>
                    </div>
                    <p className="text-xs text-slate-300 font-semibold">{d.reason}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onResolveDispute(d.id, true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer shadow-md"
                    >
                      <Check className="w-4 h-4" />
                      기존 작성 초기화 (재입력 허용)
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveDispute(d.id, false)}
                      className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-extrabold text-xs sm:text-sm cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      확인 완료(유지)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ===================================================================
            LIVE ON-AIR MONITOR + NEXT SLIDE PREVIEW + BGM DISSOLVE MIXER
           =================================================================== */}
        <section
          aria-label="송출 큐 및 음향 컨트롤"
          className="bg-[#111e3b] border border-[#e5b446]/35 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#071126] border-2 border-rose-500/80 rounded-2xl p-4 sm:p-5 space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-xs font-black">
                  🔴 현재 본당 송출 화면 (CUE {safeCueIdx + 1} / {cueDeck.length})
                </span>
                <span className="text-xs font-bold text-rose-300">ON AIR</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white pt-1">
                {currentCue.label}
              </h2>
              <p className="text-xs sm:text-sm text-blue-200/90 font-semibold">
                {currentCue.previewSummary}
              </p>
            </div>

            <div className="bg-[#091733] border-2 border-[#fde9a7]/45 rounded-2xl p-4 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#fde9a7] text-[#021a44] text-xs font-black">
                  ⏭️ 다음 슬라이드 미리보기 {nextCue ? `(CUE ${safeCueIdx + 2})` : '(마지막)'}
                </span>
                <span className="text-xs font-bold text-[#fde9a7]">STANDBY</span>
              </div>
              {nextCue ? (
                <>
                  <h2 className="text-lg sm:text-2xl font-black text-[#fde9a7] pt-1">
                    {nextCue.label}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 font-semibold">
                    {nextCue.previewSummary}
                  </p>
                </>
              ) : (
                <p className="text-base font-extrabold text-slate-400 py-3">
                  현재 마지막 그랜드 엔딩 슬라이드입니다.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-center">
            <div className="xl:col-span-5 flex items-center gap-2.5">
              <button
                type="button"
                disabled={safeCueIdx === 0}
                onClick={() => onUpdateRemoteState({ cueIndex: Math.max(0, safeCueIdx - 1) })}
                className="px-4 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 disabled:opacity-35 font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
                이전 장면
              </button>

              <button
                type="button"
                disabled={safeCueIdx >= cueDeck.length - 1}
                onClick={() =>
                  onUpdateRemoteState({
                    cueIndex: Math.min(cueDeck.length - 1, safeCueIdx + 1),
                  })
                }
                className="flex-1 py-3.5 px-5 rounded-2xl brand-gold-btn disabled:opacity-40 font-black text-base sm:text-lg inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <span>다음 장면 송출</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="xl:col-span-3">
              <select
                aria-label="전체 큐 장면 선택 이동"
                value={safeCueIdx}
                onChange={(e) => onUpdateRemoteState({ cueIndex: Number(e.target.value) })}
                className="w-full rounded-2xl bg-[#071126] border border-white/20 px-3.5 py-3.5 text-xs sm:text-sm font-extrabold text-[#fde9a7]"
              >
                {cueDeck.map((c, idx) => (
                  <option key={idx} value={idx} className="text-slate-900 bg-white">
                    {idx + 1}. {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="xl:col-span-4 bg-[#071126] border border-white/15 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  onUpdateRemoteState({ bgmDissolveMuted: !remoteState.bgmDissolveMuted })
                }
                aria-pressed={remoteState.bgmDissolveMuted}
                className={`px-3.5 py-2 rounded-xl font-black text-xs sm:text-sm inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                  remoteState.bgmDissolveMuted
                    ? 'bg-rose-600 text-white shadow-md'
                    : 'bg-emerald-500 text-slate-950 shadow-md'
                }`}
              >
                {remoteState.bgmDissolveMuted ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    외부음악용 디졸브 음소거중 (켜기)
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    웹앱 BGM 스르륵 음소거 (1.8초)
                  </>
                )}
              </button>

              <div className="flex items-center gap-2 flex-1 min-w-[90px]">
                <Music className="w-4 h-4 text-[#fde9a7] shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  aria-label="송출 배경음악 볼륨"
                  value={Math.round((remoteState.bgmVolume ?? 0.75) * 100)}
                  onChange={(e) =>
                    onUpdateRemoteState({ bgmVolume: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-[#f2c75c] cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* GLOBAL ZION NIGHT BACKDROP FADE-COVER BUTTON (ALWAYS 1-TAP ACCESSIBLE!) */}
              <button
                type="button"
                aria-pressed={backdropOn}
                onClick={() => onToggleBackdrop?.()}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer shadow-md ${
                  backdropOn
                    ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 ring-2 ring-[#fde9a7]'
                    : 'bg-[#03317b] hover:bg-[#053f9e] text-[#fde9a7] border border-[#f2c75c]/60'
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                {backdropOn
                  ? '🖼️ 시온의 밤 배경화면 송출 중 (누르면 페이드 해제)'
                  : '🖼️ 시온의 밤 배경화면 덮기 (페이드)'}
              </button>

              {/* SPEECH UNDERBED / DUCKING TOGGLE (SMOOTH 1.1s FADE DOWN TO 28% / BACK UP TO 100%) */}
              <button
                type="button"
                aria-pressed={audioDucked}
                onClick={() => onToggleUnderbed?.()}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer shadow-md ${
                  audioDucked
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 ring-2 ring-white animate-pulse'
                    : 'bg-indigo-900/80 hover:bg-indigo-800 text-amber-200 border border-amber-300/45'
                }`}
              >
                <Volume2 className="w-4 h-4" />
                {audioDucked
                  ? '🎙️ 언더베드 낮춤 중 (28% · 누르면 다시 살아남)'
                  : '🔉 언더베드 (말할 때 배경음 낮추기)'}
              </button>

              <span className="text-xs font-bold text-slate-400 ml-1 mr-0.5">빠른 구간:</span>
              <button
                type="button"
                onClick={() => onUpdateRemoteState({ cueIndex: 0 })}
                className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-bold text-blue-200 cursor-pointer"
              >
                06시 대기화면
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateRemoteState({ cueIndex: DEFAULT_LANTERN_WALL_CUE_INDEX })
                }
                className="px-3 py-1.5 rounded-xl bg-blue-600/40 hover:bg-blue-600/65 border border-blue-300/30 text-xs font-extrabold text-white cursor-pointer"
              >
                🏮 한마디 등불월 (기본화면)
              </button>
              <button
                type="button"
                onClick={() => jumpToCueType('TALENT_INTRO_VIDEO')}
                className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-300/35 text-xs font-extrabold text-[#fde9a7] cursor-pointer"
              >
                🎬 장기자랑 시상 시작
              </button>
              <button
                type="button"
                onClick={() => jumpToCueType('AWARD_INTRO_VIDEO')}
                className="px-3 py-1.5 rounded-xl bg-purple-500/25 hover:bg-purple-500/40 border border-purple-300/35 text-xs font-extrabold text-purple-100 cursor-pointer"
              >
                🔮 신천지 표어 시상 시작
              </button>
              <button
                type="button"
                onClick={() => jumpToCueType('RACE_STANDBY')}
                className="px-3 py-1.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/35 text-xs font-extrabold text-rose-100 cursor-pointer"
              >
                💓 {MOTTO_EMPATHY_TITLE}
              </button>
              <button
                type="button"
                onClick={() => jumpToCueType('GRAND_ENDING')}
                className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-bold text-[#fde9a7] cursor-pointer"
              >
                ✨ 공식 표어 엔딩
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {currentCue.type === 'LANTERN_WALL' && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRemoteState({ streamPaused: !remoteState.streamPaused })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold text-[#fde9a7] cursor-pointer"
                  >
                    {remoteState.streamPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5" /> 등불 흐름 재생
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" /> 등불 흐름 일시정지
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerRemoteAction('SIMULATE_LANTERN')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600/80 hover:bg-emerald-500 text-xs font-extrabold text-white cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> 등불 도착 시연 송출
                  </button>
                </>
              )}

              {(currentCue.type === 'AWARD_WINNER' || currentCue.type === 'RACE_SPOTLIGHT') && (
                <>
                  <button
                    type="button"
                    onClick={() => onTriggerRemoteAction('RESCUE_ABSENT')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs sm:text-sm font-black text-white shadow-lg cursor-pointer"
                  >
                    <UserX className="w-4 h-4" />
                    현재 수상자 불참 → 청랑·청순 차순위 당김 송출!
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerRemoteAction('RESET_ABSENT')}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    불참 초기화
                  </button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* 3-TAB STUDIO MANAGEMENT SWITCHER */}
        <div className="bg-[#111e3b] rounded-2xl p-2 border border-white/12">
          <div role="tablist" aria-label="방송실 운영 탭" className="mwg-tablist">
            {deskTabs.map((t, idx) => {
              const selected = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(t.id)}
                  className={`mwg-tab px-4 py-3 pb-3.5 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
                    selected
                      ? 'bg-[#03317b] text-[#fde9a7]'
                      : 'text-slate-300 hover:bg-white/8'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ===================================================================
            TAB 0: VERTICAL EVENT CUE-SHEET + ONE-SHOT FADE MUSIC + CHECKPOINTS
            (Synced across 1번 모니터, 2번 모니터, 원격 폰, 피클 미니앱!)
           =================================================================== */}
        {activeTab === 'SHOW_CUE_DECK' && (
          <div className="space-y-4">
            {/* Top Remote Status Strip */}
            <div className="bg-[#132347] border border-[#f2c75c]/45 rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-xl">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[11px] font-black">
                    📡 방송실 ↔ 원격 폰 · 피클 실시간 연동 ON
                  </span>
                  <span className="text-xs font-extrabold text-[#fde9a7]">
                    진행 체크포인트: {completedSet.size} / {EVENT_SHOW_CUE_ITEMS.length} 완료
                  </span>
                </div>
                <p className="text-xs text-blue-100/85 font-semibold">
                  음악은 <strong>무조건 1회 재생 후 자동 정지</strong>되며, 재생 중 버튼을 다시 누르면 <strong>부드럽게 페이드아웃</strong>되며 원래 색으로 돌아옵니다.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {activeCueItemForAudio && (
                  <button
                    type="button"
                    onClick={() => handleClickCueAudio(activeCueItemForAudio.audioSlotId)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs sm:text-sm font-black shadow-lg cursor-pointer animate-pulse"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    재생 중: {activeCueItemForAudio.audioLabel} (페이드 중단)
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setLocalAudioOutput((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    localAudioOutput
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-white/8 hover:bg-white/15 text-slate-200 border-white/15'
                  }`}
                >
                  {localAudioOutput ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  {localAudioOutput
                    ? '이 기기 소리 출력 ON (직접 재생)'
                    : '이 기기 소리 OFF (방송실 1번 창에서 출력)'}
                </button>
              </div>
            </div>

            {/* Vertical Ordered Event Cue Sheet Stack */}
            <div className="space-y-2.5">
              {EVENT_SHOW_CUE_ITEMS.map((item) => {
                const checked = completedSet.has(item.id);
                const audioMeta = audioCatalog[item.audioSlotId];
                const isPlaying = activeAudioSlotId === item.audioSlotId;
                const isFading = fadingSlotId === item.audioSlotId;
                const isUploading = uploadingSlot?.slotId === item.audioSlotId;

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3.5 sm:p-4 transition shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                      isPlaying
                        ? 'bg-[#0f2c3f] border-emerald-400 ring-2 ring-emerald-400/50'
                        : checked
                        ? 'bg-[#0e172c]/70 border-white/10 opacity-65'
                        : 'bg-[#122042] border-white/15 hover:border-[#f2c75c]/50'
                    }`}
                  >
                    {/* Left: Checkpoint + Order + Cue Info */}
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        aria-label={`${item.title} 완료 체크`}
                        aria-pressed={checked}
                        onClick={() => onToggleCueCheckpoint?.(item.id)}
                        className={`mt-0.5 w-7 h-7 rounded-xl border-2 flex items-center justify-center shrink-0 transition cursor-pointer ${
                          checked
                            ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                            : 'bg-white/5 border-white/25 hover:border-[#fde9a7] text-transparent'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-lg bg-[#03317b] text-[#fde9a7] text-[11px] font-black tabular-nums">
                            {item.orderNo}
                          </span>
                          <span className="text-[11px] font-bold text-blue-200/80">
                            {item.timeHint}
                          </span>
                          {item.lightBadge && (
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[#fde9a7] text-[11px] font-extrabold">
                              {item.lightBadge}
                            </span>
                          )}
                          {isPlaying && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black animate-pulse">
                              🔊 1회 재생 중
                            </span>
                          )}
                        </div>
                        <h3
                          className={`text-sm sm:text-base font-black leading-snug ${
                            checked ? 'line-through text-slate-400' : 'text-white'
                          }`}
                        >
                          {item.title}
                        </h3>
                        <p className="text-xs text-blue-100/80 font-medium leading-snug">
                          {item.subtitle}
                        </p>
                        <p className="text-[11px] text-amber-200/80 font-semibold">
                          💡 {item.stageNotes}
                        </p>
                      </div>
                    </div>

                    {/* Right: One-Shot Music Button + MP3 Upload + Stage Shortcut */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 pl-10 lg:pl-0">
                      {/* Primary Music Play / Fade-Stop Button */}
                      <button
                        type="button"
                        disabled={!audioMeta}
                        onClick={() => handleClickCueAudio(item.audioSlotId)}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer shadow-md disabled:cursor-not-allowed ${
                          isPlaying
                            ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 ring-2 ring-emerald-200'
                            : isFading
                            ? 'bg-amber-400 text-slate-950'
                            : audioMeta
                            ? 'bg-[#1d4ed8] hover:bg-[#2563eb] text-white'
                            : 'bg-white/5 text-slate-400 border border-dashed border-white/20'
                        }`}
                      >
                        {isPlaying ? (
                          <>
                            <Square className="w-4 h-4 fill-current shrink-0" />
                            <span>재생 중 · 눌러서 페이드 중단</span>
                          </>
                        ) : isFading ? (
                          <>
                            <Volume2 className="w-4 h-4 shrink-0" />
                            <span>페이드아웃 중단 중...</span>
                          </>
                        ) : audioMeta ? (
                          <>
                            <Play className="w-4 h-4 fill-current shrink-0" />
                            <span>{item.audioLabel} (1회 재생)</span>
                          </>
                        ) : (
                          <>
                            <Music className="w-4 h-4 shrink-0" />
                            <span>{item.audioLabel} (미등록)</span>
                          </>
                        )}
                      </button>

                      {/* Upload / Replace / Delete MP3 to App Server */}
                      {onUploadCueAudio && (
                        <label
                          className={`inline-flex items-center gap-1 px-3 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                            isUploading
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-white/10 hover:bg-white/20 text-blue-100 border border-white/15'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isUploading
                              ? `업로드 ${uploadingSlot.pct}%`
                              : audioMeta
                              ? '교체'
                              : 'MP3 올리기'}
                          </span>
                          <input
                            type="file"
                            accept="audio/*,.mp3,.m4a,.wav"
                            disabled={isUploading}
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f) return;
                              setUploadingSlot({ slotId: item.audioSlotId, pct: 5 });
                              try {
                                await onUploadCueAudio(item.audioSlotId, f, (pct) =>
                                  setUploadingSlot({ slotId: item.audioSlotId, pct })
                                );
                              } finally {
                                setUploadingSlot(null);
                              }
                            }}
                          />
                        </label>
                      )}

                      {audioMeta && onDeleteCueAudio && (
                        <button
                          type="button"
                          title={`등록된 파일 삭제: ${audioMeta.fileName}`}
                          onClick={() => onDeleteCueAudio(item.audioSlotId)}
                          className="p-2.5 rounded-xl bg-white/8 hover:bg-rose-600/80 text-slate-300 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Optional Stage Screen / Lock Action */}
                      {item.projectorJumpType && (
                        <button
                          type="button"
                          onClick={() => jumpToCueType(item.projectorJumpType!)}
                          className="px-3 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-300/40 text-[#fde9a7] text-xs font-black cursor-pointer"
                        >
                          화면 전환 ▶
                        </button>
                      )}

                      {item.specialAction === 'LOCK_TALENT_VOTING' && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTalentState((prev) => ({
                              ...prev,
                              votingLocked: !prev.votingLocked,
                            }))
                          }
                          className={`px-3.5 py-2.5 rounded-xl text-xs font-black cursor-pointer inline-flex items-center gap-1 ${
                            talentState.votingLocked
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-rose-600 hover:bg-rose-500 text-white'
                          }`}
                        >
                          {talentState.votingLocked ? (
                            <>
                              <Lock className="w-3.5 h-3.5" /> 심사 마감됨
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" /> 심사 최종 마감
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 1: ZION NIGHT TALENT SHOW JUDGE CONTROL & VOTING LOCK
           =================================================================== */}
        {activeTab === 'TALENT_JUDGE' && (
          <div className="space-y-6">
            <div className="bg-[#132347] border-2 border-[#f2c75c]/55 rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-3 py-0.5 rounded-full text-xs font-black ${
                      talentAwards.isEvaluationFinalized
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-amber-300 text-slate-950'
                    }`}
                  >
                    {talentAwards.isEvaluationFinalized
                      ? '✅ 강사님·사회자 심사결과 열람 버튼 활성화됨!'
                      : '⏳ 심사위원 최종 확정 대기 중'}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-[#fde9a7]">
                    본인 최종확정: {talentAwards.confirmedJudgeCount} / {talentAwards.totalJudgeCount}명 (채점입력 {talentAwards.completedJudgeCount}명)
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-white">
                  심사위원 전원이 [최종 확정]을 누르거나 방송실에서 [강제 마감]을 누르면 강사님·사회자 화면에 순위표가 열립니다!
                </h2>
                <p className="text-xs sm:text-sm text-blue-200/85">
                  성도님 및 개별 심사위원 화면에는 전체 실시간 순위가 절대 공개되지 않습니다.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateTalentState((prev) => ({
                    ...prev,
                    votingLocked: !prev.votingLocked,
                  }))
                }
                className={`px-6 py-4 rounded-2xl font-black text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer shadow-xl transition ${
                  talentState.votingLocked
                    ? 'bg-slate-700 hover:bg-slate-600 text-white border border-white/20'
                    : 'bg-rose-600 hover:bg-rose-500 text-white ring-4 ring-rose-400/30'
                }`}
              >
                {talentState.votingLocked ? (
                  <>
                    <Unlock className="w-5 h-5" />
                    방송실 전체 마감 해제
                  </>
                ) : (
                  <>
                    <Lock className="w-5 h-5" />
                    방송실 전체 심사 강제 마감 & 확정!
                  </>
                )}
              </button>
            </div>

            {/* Live Computed Award Result Preview */}
            <section className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-[#0b1933] flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-600" />
                    실시간 자동 집계된 전 부서 수상 배정표 (강사님·사회자·관리자 전용)
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 font-semibold">
                    송출 순서: <strong>부문상 1~{talentAwards.categoryAssignments.length}번 먼저 발표</strong> → 마지막 하이라이트로 <strong>🏆 {GRAND_AWARD_TITLE}</strong> 발표!
                  </p>
                </div>
                {Object.keys(talentState.manualCategoryOverrides ?? {}).length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTalentState((prev) => ({ ...prev, manualCategoryOverrides: {} }))
                    }
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700 cursor-pointer"
                  >
                    수동 배정 초기화 (자동 최적 매칭)
                  </button>
                )}
              </div>

              {talentAwards.grandWinner && (
                <div className="brand-royal-hero rounded-2xl p-4 sm:p-5 text-white flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="inline-block px-3 py-0.5 rounded-full brand-gold-badge text-xs font-black">
                      마지막 피날레 발표 · 종합 1위 대상 (3D 트로피)
                    </span>
                    <div className="text-xl sm:text-2xl font-black pt-1">
                      🏆 {GRAND_AWARD_TITLE} —{' '}
                      <span className="text-[#fde9a7]">
                        {talentAwards.grandWinner.team.department} ({talentAwards.grandWinner.team.teamName})
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <strong className="text-xl sm:text-2xl font-black text-[#fde9a7]">
                      종합 {talentAwards.grandWinner.totalAvg.toFixed(1)} / {talentAwards.grandWinner.maxPossible}점
                    </strong>
                    <span className="block text-xs text-blue-200 font-bold">
                      백분율 {talentAwards.grandWinner.score100}점 (부문상 후보에서 자동 제외됨)
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {talentAwards.categoryAssignments.map((assign, idx) => {
                  const remainingTeams = talentAwards.allTeamRankings
                    .slice(1)
                    .map((r) => r.team);
                  return (
                    <div
                      key={assign.award.id}
                      className="rounded-2xl border border-slate-200 bg-[#f8faff] p-4 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#03317b] bg-[#e6eefc] px-2.5 py-0.5 rounded-lg">
                          송출 {idx + 1}순서 · {assign.award.criterionLabel}
                        </span>
                        <span className="text-xs font-extrabold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-lg">
                          평점 {assign.categoryAvg20.toFixed(1)}/20점 (적합도 {assign.fitScore100}%)
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <strong className="text-base sm:text-lg font-black text-[#0b1933]">
                          {assign.award.emoji} {assign.award.title}
                        </strong>
                        <span className="text-sm sm:text-base font-black text-[#03317b]">
                          → {assign.team.department} ({assign.team.teamName})
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-xs">
                        <span className="text-slate-500 truncate">{assign.team.performanceTitle}</span>
                        <select
                          aria-label={`${assign.award.title} 수동 팀 변경`}
                          value={talentState.manualCategoryOverrides?.[assign.award.id] ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            onUpdateTalentState((prev) => {
                              const nextOverrides = { ...(prev.manualCategoryOverrides ?? {}) };
                              if (!val) delete nextOverrides[assign.award.id as TalentCategoryId];
                              else nextOverrides[assign.award.id as TalentCategoryId] = val;
                              return { ...prev, manualCategoryOverrides: nextOverrides };
                            });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-bold text-slate-700 shrink-0"
                        >
                          <option value="">자동 최적 배정</option>
                          {remainingTeams.map((rt) => (
                            <option key={rt.id} value={rt.id}>
                              수동지정: {rt.department}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Judge Accounts & Final Confirmation Status + Performance Teams Editor */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <section className="lg:col-span-5 bg-white text-slate-900 rounded-3xl p-5 space-y-3.5 shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-black text-base sm:text-lg text-[#0b1933]">
                      ⚖️ 심사위원 계정 및 최종 확정 상태
                    </h3>
                    <p className="text-xs text-slate-500 font-semibold">
                      심사위원이 본인 화면에서 [최종 확정] 클릭 시 잠기며 이곳에 확정 불이 들어옵니다!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTalentState((prev) => ({
                        ...prev,
                        judges: [
                          ...prev.judges,
                          {
                            id: `judge-${Date.now()}`,
                            name: `심사위원${prev.judges.length + 1}`,
                            phoneLast4: String(1001 + prev.judges.length).slice(-4),
                            roleLabel: '심사위원',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl brand-royal-btn text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> 추가
                  </button>
                </div>

                <div className="space-y-2.5">
                  {/* Core Staff Accounts (Admin, Pastor, MC) + 4-Digit Personal PIN Reset */}
                  <div className="p-3.5 rounded-2xl bg-[#eef4ff] border border-[#03317b]/20 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-black text-[#03317b]">
                        🔐 관리자 · 강사님 · 사회자 등록 및 4자리 비번 관리
                      </span>
                      {onSaveStaffRosterToCloud && (
                        <button
                          type="button"
                          disabled={savingRoster}
                          onClick={async () => {
                            setSavingRoster(true);
                            try {
                              await onSaveStaffRosterToCloud();
                            } finally {
                              setSavingRoster(false);
                            }
                          }}
                          className="px-3 py-1 rounded-xl bg-[#03317b] hover:bg-[#053f9e] text-[#fde9a7] text-[11px] font-black cursor-pointer disabled:opacity-60"
                        >
                          {savingRoster ? '저장 중...' : '명단 서버 저장 (전 기기 반영)'}
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 font-semibold leading-snug">
                      등록된 성함·뒷자리 4자리로 최초 접속 시 본인이 <strong>전용 비밀번호 4자리</strong>를 설정하며, 이후 어떤 컴퓨터·휴대폰에서도 비밀번호로 자유롭게 접속할 수 있습니다.
                    </p>
                    <div className="space-y-1.5">
                      {(
                        [
                          {
                            accountKey: 'ADMIN:MASTER',
                            roleLabel: '관리자',
                            name: config.adminName || '정지남',
                            phoneLast4: config.adminPasscode,
                            onName: (v: string) => onUpdateConfig({ adminName: v }),
                            onPhone: (v: string) => onUpdateConfig({ adminPasscode: v }),
                          },
                          {
                            accountKey: 'PASTOR:MASTER',
                            roleLabel: '강사님',
                            name: config.pastorName || '강사님',
                            phoneLast4: config.pastorPasscode,
                            onName: (v: string) => onUpdateConfig({ pastorName: v }),
                            onPhone: (v: string) => onUpdateConfig({ pastorPasscode: v }),
                          },
                          {
                            accountKey: 'MC:MASTER',
                            roleLabel: '사회자',
                            name: config.mcName || '사회자',
                            phoneLast4: config.mcPasscode || '2026',
                            onName: (v: string) => onUpdateConfig({ mcName: v }),
                            onPhone: (v: string) => onUpdateConfig({ mcPasscode: v }),
                          },
                        ] as const
                      ).map((staff) => {
                        const pinSet = Boolean(staffPinSet[staff.accountKey]);
                        return (
                          <div
                            key={staff.accountKey}
                            className="p-2 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-lg bg-[#03317b] text-[#fde9a7] text-[10px] font-black shrink-0">
                                {staff.roleLabel}
                              </span>
                              <input
                                type="text"
                                aria-label={`${staff.roleLabel} 성함`}
                                value={staff.name}
                                onChange={(e) => staff.onName(e.target.value)}
                                className="w-20 px-2 py-1 rounded-lg bg-slate-50 border border-slate-300 text-xs font-black text-[#0b1933]"
                              />
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={4}
                                aria-label={`${staff.roleLabel} 등록번호 4자리`}
                                value={staff.phoneLast4}
                                onChange={(e) =>
                                  staff.onPhone(e.target.value.replace(/\D/g, '').slice(0, 4))
                                }
                                className="w-14 px-2 py-1 rounded-lg bg-slate-50 border border-slate-300 text-xs font-black tracking-widest text-[#03317b]"
                              />
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  pinSet
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {pinSet ? '🔒 비번 설정됨' : '🔓 최초 접속 시 설정'}
                              </span>
                              {pinSet && onResetStaffPin && (
                                <button
                                  type="button"
                                  onClick={() => onResetStaffPin(staff.accountKey, staff.roleLabel)}
                                  className="px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-black cursor-pointer"
                                >
                                  비번 초기화
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {talentState.judges.map((j) => {
                    const sheet = talentState.scores[j.id];
                    const done = isJudgeSheetComplete(sheet, activeTeams, activeCategories);
                    const confirmed = Boolean(sheet?.confirmed);
                    const judgeKey = `JUDGE:${j.id}`;
                    const pinSet = Boolean(staffPinSet[judgeKey]);
                    return (
                      <div
                        key={j.id}
                        className="p-3 rounded-2xl bg-[#f4f7fc] border border-slate-200 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <input
                            type="text"
                            aria-label="심사위원 성함"
                            value={j.name}
                            onChange={(e) =>
                              onUpdateTalentState((prev) => ({
                                ...prev,
                                judges: prev.judges.map((x) =>
                                  x.id === j.id ? { ...x, name: e.target.value } : x
                                ),
                              }))
                            }
                            className="w-24 px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-black text-[#0b1933]"
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            aria-label="심사위원 번호 뒷자리 4자리"
                            value={j.phoneLast4}
                            onChange={(e) =>
                              onUpdateTalentState((prev) => ({
                                ...prev,
                                judges: prev.judges.map((x) =>
                                  x.id === j.id
                                    ? {
                                        ...x,
                                        phoneLast4: e.target.value.replace(/\D/g, '').slice(0, 4),
                                      }
                                    : x
                                ),
                              }))
                            }
                            className="w-16 px-2 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-black tracking-widest text-[#03317b]"
                          />
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                              pinSet
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200/80 text-slate-600'
                            }`}
                          >
                            {pinSet ? '🔒 비번' : '🔓 미설정'}
                          </span>
                          {pinSet && onResetStaffPin && (
                            <button
                              type="button"
                              onClick={() => onResetStaffPin(judgeKey, j.name)}
                              className="px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-black cursor-pointer shrink-0"
                            >
                              초기화
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {confirmed ? (
                            <button
                              type="button"
                              title="클릭 시 해당 심사위원 재수정 허용"
                              onClick={() =>
                                onUpdateTalentState((prev) => {
                                  const cur = prev.scores[j.id];
                                  if (!cur) return prev;
                                  return {
                                    ...prev,
                                    scores: {
                                      ...prev.scores,
                                      [j.id]: { ...cur, confirmed: false },
                                    },
                                  };
                                })
                              }
                              className="px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-600 text-white inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Lock className="w-3 h-3" /> 확정완료 (해제)
                            </button>
                          ) : (
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-black inline-flex items-center gap-1 ${
                                done
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {done && <CheckCircle2 className="w-3 h-3" />}
                              {done ? '입력완료·미확정' : '채점중'}
                            </span>
                          )}
                          {talentState.judges.length > 1 && (
                            <button
                              type="button"
                              aria-label={`${j.name} 계정 삭제`}
                              onClick={() =>
                                onUpdateTalentState((prev) => ({
                                  ...prev,
                                  judges: prev.judges.filter((x) => x.id !== j.id),
                                }))
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="lg:col-span-7 bg-white text-slate-900 rounded-3xl p-5 space-y-3.5 shadow-lg">
                <div>
                  <h3 className="font-black text-base sm:text-lg text-[#0b1933]">
                    🎵 공연 참가 부서 및 순서 설정 (체크된 팀 수에 맞춰 부문상 자동 조정)
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold">
                    예: 7팀 참가 시(대상 1 + 부문상 6), 6팀 참가 시(대상 1 + 부문상 5)으로 자동 배정됩니다!
                  </p>
                </div>

                <div className="space-y-2">
                  {talentState.teams.map((team) => (
                    <div
                      key={team.id}
                      className={`p-3 rounded-2xl border flex flex-wrap sm:flex-nowrap items-center gap-2 ${
                        team.active
                          ? 'bg-[#f8faff] border-slate-200'
                          : 'bg-slate-100 border-slate-200 opacity-55'
                      }`}
                    >
                      <label className="inline-flex items-center gap-1.5 text-xs font-black text-[#03317b] shrink-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={team.active}
                          onChange={(e) =>
                            onUpdateTalentState((prev) => ({
                              ...prev,
                              teams: prev.teams.map((t) =>
                                t.id === team.id ? { ...t, active: e.target.checked } : t
                              ),
                            }))
                          }
                          className="w-4 h-4 accent-[#03317b]"
                        />
                        {team.order}순서
                      </label>

                      <select
                        aria-label={`${team.order}순서 부서`}
                        value={team.department}
                        onChange={(e) =>
                          onUpdateTalentState((prev) => ({
                            ...prev,
                            teams: prev.teams.map((t) =>
                              t.id === team.id
                                ? { ...t, department: e.target.value as Department }
                                : t
                            ),
                          }))
                        }
                        className="rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-extrabold text-[#0b1933]"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        aria-label={`${team.order}순서 팀명`}
                        value={team.teamName}
                        onChange={(e) =>
                          onUpdateTalentState((prev) => ({
                            ...prev,
                            teams: prev.teams.map((t) =>
                              t.id === team.id ? { ...t, teamName: e.target.value } : t
                            ),
                          }))
                        }
                        className="w-36 px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-[#0b1933]"
                      />

                      <input
                        type="text"
                        aria-label={`${team.order}순서 공연 내용`}
                        value={team.performanceTitle}
                        onChange={(e) =>
                          onUpdateTalentState((prev) => ({
                            ...prev,
                            teams: prev.teams.map((t) =>
                              t.id === team.id
                                ? { ...t, performanceTitle: e.target.value }
                                : t
                            ),
                          }))
                        }
                        className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700"
                      />
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: OFFICIAL MOTTO INPUT & PROPHET / EMPATHY WINNERS CONTROL */}
        {activeTab === 'MOTTO_AWARD' && (
          <div className="space-y-6">
            <section className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-[#0b1933]">
                    🔮 {config.officialMottoYearLabel} 신천지 공식 표어 입력 및 진행 단계 제어
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 font-semibold">
                    공식 표어를 입력해도 <strong>일반 성도 휴대폰에서는 채점 순위가 절대 보이지 않으며</strong>, 강사님 단상 뷰와 본당 송출 화면에만 반영됩니다!
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-extrabold text-slate-500">현재 단계:</span>
                  {(
                    [
                      { id: 'AUTO', label: '자동시간(06~23시)' },
                      { id: 'BEFORE_OPEN', label: '오픈전 대기' },
                      { id: 'OPEN', label: '참여 오픈중' },
                      { id: 'CLOSED_WAITING', label: '23:00 마감됨' },
                      { id: 'ANNOUNCED', label: '공식표어 채점완료' },
                    ] as const
                  ).map((ph) => (
                    <button
                      key={ph.id}
                      type="button"
                      onClick={() => onUpdateConfig({ phaseMode: ph.id })}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                        config.phaseMode === ph.id
                          ? 'brand-royal-btn text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {ph.label}
                    </button>
                  ))}
                  <span className="text-xs font-bold text-[#03317b] bg-[#eef3fb] px-2.5 py-1 rounded-lg">
                    실제 적용: {effectivePhase}
                  </span>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateConfig({
                    officialMottoAnswer: mottoDraft.trim(),
                    phaseMode: 'ANNOUNCED',
                  });
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={mottoDraft}
                  onChange={(e) => setMottoDraft(e.target.value)}
                  placeholder="송구영신예배 공식 표어 본문 입력 (예: 사명완수의 해)"
                  className="soft-input flex-1 px-4 py-3.5 text-lg font-black text-[#0b1933]"
                />
                <button
                  type="submit"
                  className="px-6 py-3.5 rounded-2xl brand-royal-btn font-black text-sm sm:text-base cursor-pointer shrink-0"
                >
                  공식 표어 확정 & 즉시 채점 반영
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-xs sm:text-sm font-bold text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <span>🔮 본상 시상 인원:</span>
                  <select
                    value={awardCutoffCount}
                    onChange={(e) =>
                      onUpdateRemoteState({ awardCutoffCount: Number(e.target.value) })
                    }
                    className="rounded-xl border border-slate-300 px-2.5 py-1.5 font-extrabold text-[#03317b]"
                  >
                    <option value={1}>1위 {MOTTO_PROPHET_TITLE} 단독 (1명)</option>
                    <option value={3}>1위 ~ 3위 {MOTTO_PROPHET_TITLE} (3명)</option>
                    <option value={5}>1위 ~ 5위 {MOTTO_PROPHET_TITLE} (5명)</option>
                  </select>
                </label>

                <label className="inline-flex items-center gap-2">
                  <span>💓 {MOTTO_EMPATHY_TITLE} 인원:</span>
                  <select
                    value={empathyCutoffCount}
                    onChange={(e) =>
                      onUpdateRemoteState({ empathyCutoffCount: Number(e.target.value) })
                    }
                    className="rounded-xl border border-slate-300 px-2.5 py-1.5 font-extrabold text-rose-700"
                  >
                    <option value={1}>TOP 1 (1명)</option>
                    <option value={3}>TOP 3 (3명)</option>
                    <option value={5}>TOP 5 (5명)</option>
                  </select>
                </label>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <section className="bg-white text-slate-900 rounded-3xl p-5 space-y-3 shadow-lg">
                <h3 className="font-black text-base sm:text-lg text-[#0b1933] flex items-center gap-1.5">
                  <Trophy className="w-5 h-5 text-amber-600" />
                  🔮 본상 정방향 순위 (1위 {MOTTO_PROPHET_TITLE} → {awardCutoffCount}위)
                </h3>
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {rankedEntries.slice(0, 10).map((entry) => {
                    const activeIdx = eligibleMain.findIndex(
                      (x) => x.participantId === entry.participantId
                    );
                    const inCutoff = activeIdx !== -1 && activeIdx < awardCutoffCount;
                    return (
                      <div
                        key={entry.participantId}
                        className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${
                          entry.absentOnStage
                            ? 'bg-rose-50 border-rose-200 opacity-60'
                            : inCutoff
                            ? 'bg-amber-50/70 border-amber-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-lg bg-[#03317b] text-[#fde9a7] text-xs font-black">
                              {entry.absentOnStage
                                ? '불참제외'
                                : activeIdx === 0
                                ? `🔮 1위 ${MOTTO_PROPHET_TITLE}`
                                : `${activeIdx + 1}위`}
                            </span>
                            <strong className="text-sm font-black text-[#0b1933]">
                              {entry.department} · {entry.name} ({entry.score.total}점)
                            </strong>
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-slate-700 truncate mt-1">
                            “{entry.mottoText}”
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onTogglePastorField(entry.participantId, 'absentOnStage')}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer ${
                            entry.absentOnStage
                              ? 'bg-rose-600 text-white'
                              : 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-50'
                          }`}
                        >
                          {entry.absentOnStage ? '불참취소' : '불참체크'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="bg-white text-slate-900 rounded-3xl p-5 space-y-3 shadow-lg">
                <h3 className="font-black text-base sm:text-lg text-[#0b1933] flex items-center gap-1.5">
                  <Heart className="w-5 h-5 text-rose-600 fill-current" />
                  💓 {MOTTO_EMPATHY_TITLE} 순위 (성도 공감순 · 본상 중복 제외)
                </h3>
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {eligibleEmpathy.slice(0, 10).map((entry, idx) => {
                    const inCutoff = idx < empathyCutoffCount;
                    return (
                      <div
                        key={entry.participantId}
                        className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${
                          inCutoff
                            ? 'bg-rose-50/70 border-rose-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-xs font-black">
                              공감 {idx + 1}위
                            </span>
                            <strong className="text-sm font-black text-[#0b1933]">
                              {entry.department} · {entry.name} (❤️ {entry.likes}표)
                            </strong>
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-slate-700 truncate mt-1">
                            “{entry.mottoText}”
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onTogglePastorField(entry.participantId, 'absentOnStage')}
                          className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-extrabold shrink-0 cursor-pointer"
                        >
                          <Award className="w-3 h-3 inline mr-0.5" />
                          불참제외
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 3: SANCTUARY BANNER GENERATOR & PARTICIPANT DATA ADMIN */}
        {activeTab === 'BANNER_ADMIN' && (
          <div className="bg-[#f4f7fc] text-slate-900 rounded-3xl p-2 sm:p-4">
            <AdminPanel
              config={config}
              effectivePhase={effectivePhase}
              participants={participants}
              rankedEntries={rankedEntries}
              disputes={disputes}
              onUpdateConfig={onUpdateConfig}
              onUpdateMessageAdmin={onUpdateMessageAdmin}
              onToggleStarredMotto={(id) => onTogglePastorField(id, 'pastorStarred')}
              onResetParticipantRecord={onResetParticipantRecord}
              onResolveDispute={onResolveDispute}
              onExitRole={() => setActiveTab('TALENT_JUDGE')}
            />
          </div>
        )}
      </div>
    </div>
  );
};
