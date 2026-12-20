import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  FileText,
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
  const [showAllCueNotes, setShowAllCueNotes] = useState(false);
  const [expandedCueIds, setExpandedCueIds] = useState<Record<string, boolean>>({});
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const localEngineRef = useRef<OneShotFadeAudioEngine | null>(null);
  const lastLocalAudioSeqRef = useRef<number>(remoteState.audioActionSeq ?? 0);

  // Sync mottoDraft when config changes remotely
  useEffect(() => {
    setMottoDraft(config.officialMottoAnswer);
  }, [config.officialMottoAnswer]);

  // Optional local audio monitoring/output on this device (OFF by default on remote phones so broadcast PC plays)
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

  const toggleCueNote = (cueId: string) => {
    setExpandedCueIds((prev) => ({ ...prev, [cueId]: !prev[cueId] }));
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
    { id: 'SHOW_CUE_DECK', label: '🎛️ 식순 · 음악' },
    { id: 'TALENT_JUDGE', label: '🎭 심사 · 계정' },
    { id: 'MOTTO_AWARD', label: '🔮 표어 · 수상' },
    { id: 'BANNER_ADMIN', label: '🎨 현수막 · 관리' },
  ];

  const completedPct = Math.round((completedSet.size / EVENT_SHOW_CUE_ITEMS.length) * 100);

  return (
    <div className="min-h-[100dvh] bg-[#0a1224] text-slate-100 pb-14">
      {/* =====================================================================
          SLIM STUDIO MASTHEAD (Clean, low-noise header)
         ===================================================================== */}
      <header className="bg-[#060c1a]/95 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 py-2.5 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black tracking-wider shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              LIVE
            </span>
            <h1 className="text-sm sm:text-base font-black text-white truncate">
              시온의 밤 방송실
            </h1>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-white/8 text-[11px] font-bold text-blue-200">
              참여 {participants.length}명
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={openProjectorPopupWindow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl brand-gold-btn text-xs font-black cursor-pointer shadow"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>송출 창</span>
              <ExternalLink className="w-3 h-3 opacity-80" />
            </button>

            {onOpenProjectorInline && (
              <button
                type="button"
                onClick={onOpenProjectorInline}
                className="hidden sm:inline-flex items-center px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-bold text-slate-200 cursor-pointer"
              >
                현재 창
              </button>
            )}

            {onOpenLiveBriefing && (
              <button
                type="button"
                onClick={onOpenLiveBriefing}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600/80 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">단상 시연</span>
              </button>
            )}

            {onExit && (
              <button
                type="button"
                onClick={onExit}
                title="로그아웃"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-rose-600/70 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">로그아웃</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 space-y-4">
        {/* ===================================================================
            URGENT DISPUTE STRIP (Only visible when a member flags a record)
           =================================================================== */}
        {openDisputes.length > 0 && (
          <section
            role="alert"
            className="bg-amber-950/90 border border-amber-400/70 rounded-2xl p-3.5 space-y-2 shadow-lg"
          >
            <div className="flex items-center gap-2 text-amber-200 font-black text-xs sm:text-sm">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <span>본인 미작성 확인 요청 {openDisputes.length}건</span>
            </div>
            <div className="space-y-1.5">
              {openDisputes.map((d) => (
                <div
                  key={d.id}
                  className="bg-[#0b152d] border border-amber-400/30 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-black shrink-0">
                      {d.department}
                    </span>
                    <strong className="font-black text-white shrink-0">
                      {d.name} ({d.phoneLast4})
                    </strong>
                    <span className="text-slate-400 truncate text-xs">{d.reason}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onResolveDispute(d.id, true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      초기화
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveDispute(d.id, false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-xs cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      유지
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ===================================================================
            COMPACT MASTER CONSOLE (2 clean bands: Slide Deck + Live Pads)
           =================================================================== */}
        <section
          aria-label="송출 및 음향 마스터 콘솔"
          className="bg-[#101c38] border border-white/12 rounded-2xl p-3.5 sm:p-4 shadow-xl space-y-3"
        >
          {/* BAND 1: ON AIR STATUS + SLIDE CONTROLS */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            {/* ON AIR Pill + Title + Subtle Standby */}
            <div className="flex-1 min-w-0 bg-[#081124] border border-rose-500/45 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black tracking-wide shrink-0">
                    ON AIR · {safeCueIdx + 1}/{cueDeck.length}
                  </span>
                  {nextCue && (
                    <span className="text-[11px] font-semibold text-slate-400 truncate hidden sm:inline">
                      다음: {nextCue.label}
                    </span>
                  )}
                </div>
                <div className="text-sm sm:text-base font-black text-white truncate mt-0.5">
                  {currentCue.label}
                </div>
              </div>

              <select
                aria-label="송출 슬라이드 선택"
                value={safeCueIdx}
                onChange={(e) => onUpdateRemoteState({ cueIndex: Number(e.target.value) })}
                className="w-36 sm:w-48 rounded-lg bg-white/8 border border-white/15 px-2.5 py-1.5 text-xs font-bold text-[#fde9a7] shrink-0 cursor-pointer"
              >
                {cueDeck.map((c, idx) => (
                  <option key={idx} value={idx} className="text-slate-900 bg-white">
                    {idx + 1}. {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Prev / Next Primary Transport */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={safeCueIdx === 0}
                onClick={() => onUpdateRemoteState({ cueIndex: Math.max(0, safeCueIdx - 1) })}
                className="px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/15 disabled:opacity-35 font-bold text-xs sm:text-sm inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                이전
              </button>

              <button
                type="button"
                disabled={safeCueIdx >= cueDeck.length - 1}
                onClick={() =>
                  onUpdateRemoteState({
                    cueIndex: Math.min(cueDeck.length - 1, safeCueIdx + 1),
                  })
                }
                className="flex-1 lg:flex-none px-5 py-2.5 rounded-xl brand-gold-btn disabled:opacity-40 font-black text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
              >
                <span>다음 송출</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* BAND 2: TACTILE ACTION PADS + VOLUME + CONTEXT ACTIONS */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Backdrop Cover Pad */}
              <button
                type="button"
                aria-pressed={backdropOn}
                onClick={() => onToggleBackdrop?.()}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                  backdropOn
                    ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 ring-2 ring-[#fde9a7]/70'
                    : 'bg-[#03317b] hover:bg-[#053f9e] text-[#fde9a7] border border-[#f2c75c]/45'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{backdropOn ? '배경 ON' : '배경 덮기'}</span>
              </button>

              {/* Underbed Ducking Pad */}
              <button
                type="button"
                aria-pressed={audioDucked}
                onClick={() => onToggleUnderbed?.()}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                  audioDucked
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 ring-2 ring-white/80 animate-pulse'
                    : 'bg-indigo-900/75 hover:bg-indigo-800 text-amber-200 border border-amber-300/35'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{audioDucked ? '언더베드 28%' : '언더베드'}</span>
              </button>

              {/* Dissolve Mute + Compact Volume Slider */}
              <div className="inline-flex items-center gap-2 bg-[#081124] border border-white/12 rounded-xl px-2.5 py-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateRemoteState({ bgmDissolveMuted: !remoteState.bgmDissolveMuted })
                  }
                  aria-pressed={remoteState.bgmDissolveMuted}
                  title="배경음악 1.8초 디졸브 음소거"
                  className={`px-2 py-0.5 rounded-lg font-black text-[11px] inline-flex items-center gap-1 cursor-pointer transition ${
                    remoteState.bgmDissolveMuted
                      ? 'bg-rose-600 text-white'
                      : 'bg-white/10 hover:bg-white/20 text-emerald-300'
                  }`}
                >
                  {remoteState.bgmDissolveMuted ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" /> 음소거됨
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" /> 소리 ON
                    </>
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  aria-label="송출 볼륨"
                  value={Math.round((remoteState.bgmVolume ?? 0.75) * 100)}
                  onChange={(e) =>
                    onUpdateRemoteState({ bgmVolume: Number(e.target.value) / 100 })
                  }
                  className="w-16 sm:w-20 accent-[#f2c75c] cursor-pointer"
                />
                <span className="text-[10px] font-bold text-slate-400 tabular-nums w-7 text-right">
                  {Math.round((remoteState.bgmVolume ?? 0.75) * 100)}%
                </span>
              </div>

              {/* Context-sensitive live controls */}
              {currentCue.type === 'LANTERN_WALL' && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRemoteState({ streamPaused: !remoteState.streamPaused })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-bold text-[#fde9a7] cursor-pointer"
                  >
                    {remoteState.streamPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5" /> 흐름 재생
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" /> 흐름 정지
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerRemoteAction('SIMULATE_LANTERN')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600/75 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> 등불 시연
                  </button>
                </>
              )}

              {(currentCue.type === 'AWARD_WINNER' || currentCue.type === 'RACE_SPOTLIGHT') && (
                <>
                  <button
                    type="button"
                    onClick={() => onTriggerRemoteAction('RESCUE_ABSENT')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-black text-white cursor-pointer shadow"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    불참 당김
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerRemoteAction('RESET_ABSENT')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-bold text-slate-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    초기화
                  </button>
                </>
              )}
            </div>

            {/* Crisp 1-Word Section Jump Chips */}
            <div className="flex items-center gap-1 flex-wrap">
              {(
                [
                  { label: '대기', action: () => onUpdateRemoteState({ cueIndex: 0 }) },
                  {
                    label: '등불월',
                    action: () =>
                      onUpdateRemoteState({ cueIndex: DEFAULT_LANTERN_WALL_CUE_INDEX }),
                  },
                  { label: '공연시상', action: () => jumpToCueType('TALENT_INTRO_VIDEO') },
                  { label: '표어시상', action: () => jumpToCueType('AWARD_INTRO_VIDEO') },
                  { label: '공감상', action: () => jumpToCueType('RACE_STANDBY') },
                  { label: '엔딩', action: () => jumpToCueType('GRAND_ENDING') },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.action}
                  className="px-2.5 py-1 rounded-lg bg-white/6 hover:bg-white/15 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer transition"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ===================================================================
            CLEAN 4-TAB NAVIGATION
           =================================================================== */}
        <div className="bg-[#101c38] rounded-2xl p-1.5 border border-white/10">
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
                  className={`mwg-tab flex-1 px-4 py-2.5 pb-3 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
                    selected
                      ? 'bg-[#03317b] text-[#fde9a7]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ===================================================================
            TAB 0: CALM, SCANNABLE 16-ROW EVENT CUE SHEET + ONE-SHOT AUDIO
           =================================================================== */}
        {activeTab === 'SHOW_CUE_DECK' && (
          <div className="space-y-3">
            {/* Slim Utility Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="inline-flex items-center gap-2">
                  <span className="text-xs font-black text-[#fde9a7] tabular-nums">
                    진행 {completedSet.size}/{EVENT_SHOW_CUE_ITEMS.length}
                  </span>
                  <div className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all"
                      style={{ width: `${completedPct}%` }}
                    />
                  </div>
                </div>

                {activeCueItemForAudio && (
                  <button
                    type="button"
                    onClick={() => handleClickCueAudio(activeCueItemForAudio.audioSlotId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black cursor-pointer animate-pulse"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>{activeCueItemForAudio.audioLabel} 중단</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowAllCueNotes((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    showAllCueNotes
                      ? 'bg-[#03317b] text-[#fde9a7] border-[#f2c75c]/45'
                      : 'bg-white/6 hover:bg-white/12 text-slate-300 border-white/10'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{showAllCueNotes ? '메모 숨김' : '메모 보기'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLocalAudioOutput((v) => !v)}
                  title="원격 폰은 OFF(방송실 1번 창 출력), 현재 기기에서 직접 들으려면 ON"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    localAudioOutput
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-white/6 hover:bg-white/12 text-slate-300 border-white/10'
                  }`}
                >
                  {localAudioOutput ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  <span>{localAudioOutput ? '이 기기 출력 ON' : '이 기기 출력 OFF'}</span>
                </button>
              </div>
            </div>

            {/* Clean 16-Row Cue List */}
            <div className="bg-[#101c38] border border-white/10 rounded-2xl divide-y divide-white/8 overflow-hidden shadow-xl">
              {EVENT_SHOW_CUE_ITEMS.map((item) => {
                const checked = completedSet.has(item.id);
                const audioMeta = audioCatalog[item.audioSlotId];
                const isPlaying = activeAudioSlotId === item.audioSlotId;
                const isFading = fadingSlotId === item.audioSlotId;
                const isUploading = uploadingSlot?.slotId === item.audioSlotId;
                const noteOpen = showAllCueNotes || Boolean(expandedCueIds[item.id]);

                return (
                  <React.Fragment key={item.id}>
                    {item.afterWatchNight && (
                      <div className="px-4 py-2 bg-[#161b3a] border-t-2 border-purple-400/50 flex items-center justify-between gap-2 text-[11px] font-black text-purple-200">
                        <span>🌙 시온의 밤 본행사 종료 → 송구영신예배 후 진행</span>
                        <span className="text-purple-300/80 font-bold">별도 특별 시상</span>
                      </div>
                    )}
                    <div
                      className={`px-3.5 py-2.5 sm:px-4 transition ${
                        isPlaying
                          ? 'bg-emerald-950/55'
                          : checked
                          ? 'bg-[#0b1326]/65 opacity-60'
                          : item.afterWatchNight
                          ? 'bg-[#131836] hover:bg-[#1a2048]'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                      {/* Left: Check + Number + Title + Light Pill + Note Toggle */}
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          aria-label={`${item.title} 완료 체크`}
                          aria-pressed={checked}
                          onClick={() => onToggleCueCheckpoint?.(item.id)}
                          className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition cursor-pointer ${
                            checked
                              ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                              : 'bg-white/5 border-white/25 hover:border-[#fde9a7] text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </button>

                        <span className="px-1.5 py-0.5 rounded-md bg-[#03317b] text-[#fde9a7] text-[11px] font-black tabular-nums shrink-0">
                          {item.orderNo}
                        </span>

                        <span
                          className={`text-sm font-extrabold truncate ${
                            checked ? 'line-through text-slate-400' : 'text-white'
                          }`}
                        >
                          {item.title}
                        </span>

                        {item.lightBadge && (
                          <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-white/8 text-[#fde9a7] text-[10px] font-bold shrink-0">
                            {item.lightBadge}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleCueNote(item.id)}
                          aria-label={`${item.title} 메모 토글`}
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
                        >
                          {noteOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Right: Compact Audio Play/Stop + MP3 + Jump */}
                      <div className="flex items-center gap-1.5 shrink-0 pl-8 md:pl-0 flex-wrap">
                        <button
                          type="button"
                          disabled={!audioMeta}
                          onClick={() => handleClickCueAudio(item.audioSlotId)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer disabled:cursor-not-allowed ${
                            isPlaying
                              ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 ring-2 ring-emerald-200/70'
                              : isFading
                              ? 'bg-amber-400 text-slate-950'
                              : audioMeta
                              ? 'bg-[#1d4ed8] hover:bg-[#2563eb] text-white'
                              : 'bg-white/5 text-slate-500 border border-dashed border-white/15'
                          }`}
                        >
                          {isPlaying ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-current" />
                              <span>페이드 중단</span>
                            </>
                          ) : isFading ? (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>페이드 중</span>
                            </>
                          ) : audioMeta ? (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>재생</span>
                            </>
                          ) : (
                            <>
                              <Music className="w-3.5 h-3.5" />
                              <span>음원 없음</span>
                            </>
                          )}
                        </button>

                        {onUploadCueAudio && (
                          <label
                            title={audioMeta ? `등록됨: ${audioMeta.fileName}` : 'MP3 파일 업로드'}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                              isUploading
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white/8 hover:bg-white/15 text-slate-200'
                            }`}
                          >
                            <Upload className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isUploading
                                ? `${uploadingSlot.pct}%`
                                : audioMeta
                                ? '교체'
                                : 'MP3'}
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
                            title={`삭제: ${audioMeta.fileName}`}
                            onClick={() => onDeleteCueAudio(item.audioSlotId)}
                            className="p-1.5 rounded-xl bg-white/6 hover:bg-rose-600/80 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {item.projectorJumpType && (
                          <button
                            type="button"
                            onClick={() => jumpToCueType(item.projectorJumpType!)}
                            className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 text-[#fde9a7] text-xs font-black cursor-pointer"
                          >
                            화면 ▶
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
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-black cursor-pointer inline-flex items-center gap-1 ${
                              talentState.votingLocked
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-rose-600 hover:bg-rose-500 text-white'
                            }`}
                          >
                            <Lock className="w-3 h-3" />
                            <span>{talentState.votingLocked ? '마감됨' : '심사 마감'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Collapsible Stage Notes (Hidden by default for clean visual clarity) */}
                    {noteOpen && (
                      <div className="mt-2 ml-8 pl-3 border-l-2 border-[#f2c75c]/40 text-xs space-y-0.5 text-slate-300">
                        <div className="flex items-center gap-2 text-blue-200/90 font-semibold flex-wrap">
                          <span>{item.timeHint}</span>
                          <span>·</span>
                          <span>{item.subtitle}</span>
                          {audioMeta && (
                            <span className="text-emerald-300 font-bold">
                              · 🎵 {audioMeta.fileName}
                            </span>
                          )}
                        </div>
                        <p className="text-amber-200/85 font-medium">💡 {item.stageNotes}</p>
                      </div>
                    )}
                  </div>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 1: TALENT SHOW JUDGING, STAFF PINS & TEAMS (Decluttered)
           =================================================================== */}
        {activeTab === 'TALENT_JUDGE' && (
          <div className="space-y-4">
            {/* Compact Judging Lock Strip */}
            <div className="bg-[#101c38] border border-white/12 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-black ${
                    talentAwards.isEvaluationFinalized
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-amber-300 text-slate-950'
                  }`}
                >
                  {talentAwards.isEvaluationFinalized ? '순위표 공개됨' : '심사 진행 중'}
                </span>
                <span className="text-sm font-black text-white">
                  최종 확정 {talentAwards.confirmedJudgeCount} / {talentAwards.totalJudgeCount}명
                </span>
                <span className="text-xs font-semibold text-slate-400">
                  (채점 입력 {talentAwards.completedJudgeCount}명)
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateTalentState((prev) => ({
                    ...prev,
                    votingLocked: !prev.votingLocked,
                  }))
                }
                className={`px-4 py-2 rounded-xl font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer transition ${
                  talentState.votingLocked
                    ? 'bg-slate-700 hover:bg-slate-600 text-white'
                    : 'bg-rose-600 hover:bg-rose-500 text-white shadow'
                }`}
              >
                {talentState.votingLocked ? (
                  <>
                    <Unlock className="w-4 h-4" /> 마감 해제
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" /> 심사 강제 마감
                  </>
                )}
              </button>
            </div>

            {/* Clean Award Assignment Preview */}
            <section className="bg-white text-slate-900 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-base font-black text-[#0b1933] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-600" />
                  자동 집계 수상 배정표
                </h2>
                {Object.keys(talentState.manualCategoryOverrides ?? {}).length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTalentState((prev) => ({ ...prev, manualCategoryOverrides: {} }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    자동 배정 복원
                  </button>
                )}
              </div>

              {talentAwards.grandWinner && (
                <div className="brand-royal-hero rounded-xl px-4 py-3 text-white flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full brand-gold-badge text-[11px] font-black">
                      대상 · 종합 1위
                    </span>
                    <strong className="text-base sm:text-lg font-black">
                      🏆 {GRAND_AWARD_TITLE} —{' '}
                      <span className="text-[#fde9a7]">
                        {talentAwards.grandWinner.team.teamName.startsWith(
                          talentAwards.grandWinner.team.department
                        )
                          ? talentAwards.grandWinner.team.teamName
                          : `${talentAwards.grandWinner.team.department} (${talentAwards.grandWinner.team.teamName})`}
                      </span>
                    </strong>
                  </div>
                  <strong className="text-sm sm:text-base font-black text-[#fde9a7] tabular-nums">
                    {talentAwards.grandWinner.totalAvg.toFixed(1)}/{talentAwards.grandWinner.maxPossible}점 ({talentAwards.grandWinner.score100}%)
                  </strong>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {talentAwards.categoryAssignments.map((assign, idx) => {
                  const remainingTeams = talentAwards.allTeamRankings
                    .slice(1)
                    .map((r) => r.team);
                  return (
                    <div
                      key={assign.award.id}
                      className="rounded-xl border border-slate-200 bg-[#f8faff] px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-bold">
                          <span className="text-[#03317b] font-black">{idx + 1}순서</span>
                          <span>·</span>
                          <span>{assign.categoryAvg20.toFixed(1)}/20점</span>
                        </div>
                        <div className="text-sm font-black text-[#0b1933] truncate">
                          {assign.award.emoji} {assign.award.title} →{' '}
                          <span className="text-[#03317b]">{assign.team.department}</span>
                        </div>
                      </div>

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
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700 shrink-0"
                      >
                        <option value="">자동</option>
                        {remainingTeams.map((rt) => (
                          <option key={rt.id} value={rt.id}>
                            {rt.department}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Staff/Judges Accounts + Teams Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <section className="lg:col-span-5 bg-white text-slate-900 rounded-2xl p-4 space-y-3 shadow-lg">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-black text-sm sm:text-base text-[#0b1933]">
                    🔐 운영진 · 심사위원 (4자리 비번)
                  </h3>
                  <div className="flex items-center gap-1.5">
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
                        className="px-2.5 py-1 rounded-lg bg-[#03317b] hover:bg-[#053f9e] text-[#fde9a7] text-[11px] font-black cursor-pointer disabled:opacity-60"
                      >
                        {savingRoster ? '저장 중' : '명단 저장'}
                      </button>
                    )}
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
                      className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#03317b] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> 추가
                    </button>
                  </div>
                </div>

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
                        className="p-2 rounded-xl bg-[#eef4ff] border border-[#03317b]/15 flex items-center justify-between gap-1.5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="px-2 py-0.5 rounded-md bg-[#03317b] text-[#fde9a7] text-[10px] font-black shrink-0">
                            {staff.roleLabel}
                          </span>
                          <input
                            type="text"
                            aria-label={`${staff.roleLabel} 성함`}
                            value={staff.name}
                            onChange={(e) => staff.onName(e.target.value)}
                            className="w-18 px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#0b1933]"
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            aria-label={`${staff.roleLabel} 등록번호`}
                            value={staff.phoneLast4}
                            onChange={(e) =>
                              staff.onPhone(e.target.value.replace(/\D/g, '').slice(0, 4))
                            }
                            className="w-13 px-1.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-black tracking-wider text-[#03317b]"
                          />
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              pinSet ? 'bg-emerald-100 text-emerald-800' : 'bg-white text-slate-500'
                            }`}
                          >
                            {pinSet ? '비번 ON' : '미설정'}
                          </span>
                          {pinSet && onResetStaffPin && (
                            <button
                              type="button"
                              onClick={() => onResetStaffPin(staff.accountKey, staff.roleLabel)}
                              className="px-1.5 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer"
                            >
                              초기화
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {talentState.judges.map((j) => {
                    const sheet = talentState.scores[j.id];
                    const done = isJudgeSheetComplete(sheet, activeTeams, activeCategories);
                    const confirmed = Boolean(sheet?.confirmed);
                    const judgeKey = `JUDGE:${j.id}`;
                    const pinSet = Boolean(staffPinSet[judgeKey]);
                    return (
                      <div
                        key={j.id}
                        className="p-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-1.5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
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
                            className="w-20 px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#0b1933]"
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            aria-label="심사위원 번호"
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
                            className="w-13 px-1.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-black tracking-wider text-[#03317b]"
                          />
                          {pinSet && onResetStaffPin && (
                            <button
                              type="button"
                              title="비번 초기화"
                              onClick={() => onResetStaffPin(judgeKey, j.name)}
                              className="px-1.5 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer shrink-0"
                            >
                              비번초기화
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {confirmed ? (
                            <button
                              type="button"
                              title="클릭 시 재수정 허용"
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
                              className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white cursor-pointer"
                            >
                              확정 (해제)
                            </button>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-0.5 ${
                                done ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {done && <CheckCircle2 className="w-3 h-3" />}
                              {done ? '입력됨' : '채점중'}
                            </span>
                          )}
                          {talentState.judges.length > 1 && (
                            <button
                              type="button"
                              aria-label={`${j.name} 삭제`}
                              onClick={() =>
                                onUpdateTalentState((prev) => ({
                                  ...prev,
                                  judges: prev.judges.filter((x) => x.id !== j.id),
                                }))
                              }
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="lg:col-span-7 bg-white text-slate-900 rounded-2xl p-4 space-y-3 shadow-lg">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-sm sm:text-base text-[#0b1933]">
                    🎵 참가 부서 ({activeTeams.length}팀)
                  </h3>
                  <span className="text-[11px] font-bold text-slate-500">
                    대상 1 + 부문상 {activeCategories.length}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {talentState.teams.map((team) => (
                    <div
                      key={team.id}
                      className={`p-2 rounded-xl border flex flex-wrap sm:flex-nowrap items-center gap-2 ${
                        team.active
                          ? 'bg-[#f8faff] border-slate-200'
                          : 'bg-slate-100 border-slate-200 opacity-50'
                      }`}
                    >
                      <label className="inline-flex items-center gap-1 text-xs font-black text-[#03317b] shrink-0 cursor-pointer">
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
                        {team.order}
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
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-[#0b1933]"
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
                        className="w-28 px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#0b1933]"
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
                        className="flex-1 min-w-[120px] px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700"
                      />
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 2: OFFICIAL MOTTO INPUT & WINNERS (Decluttered)
           =================================================================== */}
        {activeTab === 'MOTTO_AWARD' && (
          <div className="space-y-4">
            <section className="bg-white text-slate-900 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-black text-[#0b1933]">
                  🔮 {config.officialMottoYearLabel} 공식 표어 및 진행 단계
                </h2>
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      { id: 'AUTO', label: '자동' },
                      { id: 'BEFORE_OPEN', label: '오픈전' },
                      { id: 'OPEN', label: '참여중' },
                      { id: 'CLOSED_WAITING', label: '마감' },
                      { id: 'ANNOUNCED', label: '채점완료' },
                    ] as const
                  ).map((ph) => (
                    <button
                      key={ph.id}
                      type="button"
                      onClick={() => onUpdateConfig({ phaseMode: ph.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                        config.phaseMode === ph.id
                          ? 'brand-royal-btn text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {ph.label}
                    </button>
                  ))}
                  <span className="text-[11px] font-bold text-[#03317b] bg-[#eef3fb] px-2 py-1 rounded-lg">
                    {effectivePhase}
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
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={mottoDraft}
                  onChange={(e) => setMottoDraft(e.target.value)}
                  placeholder="송구영신예배 공식 표어 입력 (예: 사명완수의 해)"
                  className="soft-input flex-1 px-4 py-2.5 text-base font-black text-[#0b1933]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl brand-royal-btn font-black text-sm cursor-pointer shrink-0"
                >
                  확정 · 채점 반영
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-xs font-bold text-slate-700">
                <label className="inline-flex items-center gap-1.5">
                  <span>🔮 본상 인원</span>
                  <select
                    value={awardCutoffCount}
                    onChange={(e) =>
                      onUpdateRemoteState({ awardCutoffCount: Number(e.target.value) })
                    }
                    className="rounded-lg border border-slate-300 px-2 py-1 font-extrabold text-[#03317b]"
                  >
                    <option value={1}>1명 (1위 단독)</option>
                    <option value={3}>3명 (1~3위)</option>
                    <option value={5}>5명 (1~5위)</option>
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5">
                  <span>💓 공감상 인원</span>
                  <select
                    value={empathyCutoffCount}
                    onChange={(e) =>
                      onUpdateRemoteState({ empathyCutoffCount: Number(e.target.value) })
                    }
                    className="rounded-lg border border-slate-300 px-2 py-1 font-extrabold text-rose-700"
                  >
                    <option value={1}>1명 (TOP 1)</option>
                    <option value={3}>3명 (TOP 3)</option>
                    <option value={5}>5명 (TOP 5)</option>
                  </select>
                </label>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="bg-white text-slate-900 rounded-2xl p-4 space-y-2.5 shadow-lg">
                <h3 className="font-black text-sm sm:text-base text-[#0b1933] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-600" />
                  🔮 {MOTTO_PROPHET_TITLE} 순위
                </h3>
                <div className="space-y-1.5 max-h-[400px] overflow-y-auto pr-1">
                  {rankedEntries.slice(0, 10).map((entry) => {
                    const activeIdx = eligibleMain.findIndex(
                      (x) => x.participantId === entry.participantId
                    );
                    const inCutoff = activeIdx !== -1 && activeIdx < awardCutoffCount;
                    return (
                      <div
                        key={entry.participantId}
                        className={`px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                          entry.absentOnStage
                            ? 'bg-rose-50 border-rose-200 opacity-60'
                            : inCutoff
                            ? 'bg-amber-50/75 border-amber-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded-md bg-[#03317b] text-[#fde9a7] text-[11px] font-black shrink-0">
                              {entry.absentOnStage ? '불참' : `${activeIdx + 1}위`}
                            </span>
                            <strong className="text-xs sm:text-sm font-black text-[#0b1933] truncate">
                              {entry.department} · {entry.name} ({entry.score.total}점)
                            </strong>
                          </div>
                          <p className="text-xs font-semibold text-slate-600 truncate mt-0.5">
                            “{entry.mottoText}”
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onTogglePastorField(entry.participantId, 'absentOnStage')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                            entry.absentOnStage
                              ? 'bg-rose-600 text-white'
                              : 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-50'
                          }`}
                        >
                          {entry.absentOnStage ? '취소' : '불참'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="bg-white text-slate-900 rounded-2xl p-4 space-y-2.5 shadow-lg">
                <h3 className="font-black text-sm sm:text-base text-[#0b1933] flex items-center gap-1.5">
                  <Heart className="w-4 h-4 text-rose-600 fill-current" />
                  💓 {MOTTO_EMPATHY_TITLE} 순위 (본상 중복 제외)
                </h3>
                <div className="space-y-1.5 max-h-[400px] overflow-y-auto pr-1">
                  {eligibleEmpathy.slice(0, 10).map((entry, idx) => {
                    const inCutoff = idx < empathyCutoffCount;
                    return (
                      <div
                        key={entry.participantId}
                        className={`px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                          inCutoff
                            ? 'bg-rose-50/75 border-rose-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-black shrink-0">
                              {idx + 1}위
                            </span>
                            <strong className="text-xs sm:text-sm font-black text-[#0b1933] truncate">
                              {entry.department} · {entry.name} (❤️ {entry.likes})
                            </strong>
                          </div>
                          <p className="text-xs font-semibold text-slate-600 truncate mt-0.5">
                            “{entry.mottoText}”
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onTogglePastorField(entry.participantId, 'absentOnStage')}
                          className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          불참
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 3: BANNER GENERATOR & PARTICIPANT DATA ADMIN
           =================================================================== */}
        {activeTab === 'BANNER_ADMIN' && (
          <div className="bg-[#f4f7fc] text-slate-900 rounded-2xl p-2 sm:p-4">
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
              onExitRole={() => setActiveTab('SHOW_CUE_DECK')}
            />
          </div>
        )}
      </div>
    </div>
  );
};
