import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronUp,
  Clock,
  Heart,
  Maximize,
  Minimize,
  QrCode,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_PEEK_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import { stripYearPrefix } from '../lib/scoring';
import { broadcastSfx } from '../lib/soundEffects';
import {
  DEPARTMENT_BADGE_STYLES,
  formatAuthorSignature,
  formatKoreanText,
  getAdaptiveMottoSizeClass,
  getAdaptiveStickerSizeClass,
  STICKER_FONTS,
  STICKER_THEMES,
} from '../lib/styles';
import { MOTTO_EMPATHY_TITLE, MOTTO_PROPHET_TITLE } from '../lib/talentScoring';
import type { ParticipantRecord } from '../lib/types';
import { useEventTimers } from '../lib/useCountdown';

export type BriefingStageStep =
  | 'STEP_0_TITLE_COVER'
  | 'STEP_1_WAITING_QR'
  | 'STEP_2_REAL_MEMBER_INPUT'
  | 'STEP_3_LANTERN_PROJECTOR'
  | 'STEP_4_MOTTO_PROJECTOR'
  | 'STEP_5_CRITERIA_CLOSING';

interface LiveBriefingPresenterViewProps {
  step: BriefingStageStep;
  onChangeStep: (next: BriefingStageStep) => void;
  yearLabel: string;
  participants: ParticipantRecord[];
  joinQrUrl: string;
  isCloudConnected: boolean;
  onToggleLikeMotto?: (targetParticipantId: string) => void;
  onWipeCleanZeroData: () => void;
  onExitToLauncher: () => void;
  /** Rendered inside STEP_2_REAL_MEMBER_INPUT: the exact real MemberPortal component! */
  realMemberPortalNode: React.ReactNode;
}

/**
 * Wireless-HDMI Podium Live Briefing & Congregation Rehearsal Controller
 * Uses the EXACT real app visuals & real MemberPortal with ZERO award ranking spoilers!
 */
export const LiveBriefingPresenterView: React.FC<LiveBriefingPresenterViewProps> = ({
  step,
  onChangeStep,
  yearLabel,
  participants,
  joinQrUrl,
  isCloudConnected,
  onToggleLikeMotto,
  onWipeCleanZeroData,
  onExitToLauncher,
  realMemberPortalNode,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [barCollapsed, setBarCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [confirmCleanOpen, setConfirmCleanOpen] = useState(false);

  // Auto-fit projector zoom for large sanctuary screens (1080p/QHD/4K) — adjustable live via A- / A+
  const [screenZoom, setScreenZoom] = useState<number>(() => {
    if (typeof window === 'undefined') return 125;
    if (window.innerWidth >= 2200) return 155;
    if (window.innerWidth >= 1600) return 135;
    if (window.innerWidth >= 1280) return 125;
    if (window.innerWidth >= 1024) return 110;
    return 100;
  });

  // MemberPortal (Step 3) is designed for phones, so give it an extra +10% projector boost on desktop!
  const activeSlideZoom =
    step === 'STEP_2_REAL_MEMBER_INPUT'
      ? Math.min(200, screenZoom + (screenZoom >= 110 ? 10 : 0))
      : screenZoom;

  const timers = useEventTimers(true);

  useEffect(() => {
    QRCode.toDataURL(joinQrUrl, {
      width: 560,
      margin: 2,
      color: { dark: '#03317b', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [joinQrUrl]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    } else {
      // Request fullscreen on documentElement so native page scrollbars & wheel always work (including over remote desktop!)
      await document.documentElement.requestFullscreen?.().catch(() => {
        containerRef.current?.requestFullscreen?.().catch(() => {});
      });
    }
  };

  const scrollPageBy = (deltaY: number) => {
    window.scrollBy({ top: deltaY, behavior: 'smooth' });
    if (containerRef.current && containerRef.current.scrollHeight > containerRef.current.clientHeight) {
      containerRef.current.scrollBy({ top: deltaY, behavior: 'smooth' });
    }
  };

  // Messages & Mottos lists
  const visibleMessages = useMemo(
    () =>
      participants.filter(
        (p) =>
          p.message &&
          !p.message.hidden &&
          (p.message.editedText ?? p.message.text).trim().length > 0
      ),
    [participants]
  );

  const visibleMottos = useMemo(
    () => participants.filter((p) => p.motto && p.motto.rawText.trim().length > 0),
    [participants]
  );

  // Live Arrival Spotlight for Step 3 (Lantern Wall)
  const [latestLanternSpotlight, setLatestLanternSpotlight] =
    useState<ParticipantRecord | null>(null);
  const prevMsgIdsRef = useRef<Set<string>>(new Set(visibleMessages.map((p) => p.id)));

  useEffect(() => {
    const curIds = new Set(visibleMessages.map((p) => p.id));
    const newlyArrived = visibleMessages.find((p) => !prevMsgIdsRef.current.has(p.id));
    prevMsgIdsRef.current = curIds;

    if (newlyArrived && step === 'STEP_3_LANTERN_PROJECTOR') {
      setLatestLanternSpotlight(newlyArrived);
      broadcastSfx.playLanternArrival(0.75);
      const t = window.setTimeout(() => setLatestLanternSpotlight(null), 4200);
      return () => window.clearTimeout(t);
    }
  }, [visibleMessages, step]);

  // Live Arrival Spotlight for Step 4 (Motto Wall — NO scores/ranks/names shown!)
  const [latestMottoSpotlight, setLatestMottoSpotlight] =
    useState<ParticipantRecord | null>(null);
  const prevMottoIdsRef = useRef<Set<string>>(new Set(visibleMottos.map((p) => p.id)));

  useEffect(() => {
    const curIds = new Set(visibleMottos.map((p) => p.id));
    const newlyArrived = visibleMottos.find((p) => !prevMottoIdsRef.current.has(p.id));
    prevMottoIdsRef.current = curIds;

    if (newlyArrived && step === 'STEP_4_MOTTO_PROJECTOR') {
      setLatestMottoSpotlight(newlyArrived);
      broadcastSfx.playLanternArrival(0.75);
      const t = window.setTimeout(() => setLatestMottoSpotlight(null), 3800);
      return () => window.clearTimeout(t);
    }
  }, [visibleMottos, step]);

  const stageButtons: { id: BriefingStageStep; label: string }[] = [
    { id: 'STEP_0_TITLE_COVER', label: '① 타이틀 표지' },
    { id: 'STEP_1_WAITING_QR', label: '② QR코드 화면' },
    { id: 'STEP_2_REAL_MEMBER_INPUT', label: '③ 입력·한마디·표어 체험' },
    { id: 'STEP_3_LANTERN_PROJECTOR', label: `④ 등불 실시간 (${visibleMessages.length})` },
    { id: 'STEP_4_MOTTO_PROJECTOR', label: `⑤ 표어·공감 보기 (${visibleMottos.length})` },
    { id: 'STEP_5_CRITERIA_CLOSING', label: '⑥ 시상기준 · 마무리' },
  ];

  const currentIdx = stageButtons.findIndex((s) => s.id === step);
  const prevStep = currentIdx > 0 ? stageButtons[currentIdx - 1] : null;
  const nextStep = currentIdx >= 0 && currentIdx < stageButtons.length - 1 ? stageButtons[currentIdx + 1] : null;

  return (
    <div
      ref={containerRef}
      className="min-h-[100dvh] w-full flex flex-col bg-[#f4f7fc] overflow-y-auto overflow-x-hidden"
    >
      {/* Top Wireless-HDMI Presenter Stage Switcher Bar (ZERO award spoilers!) */}
      {barCollapsed ? (
        <div className="fixed top-2 right-2 z-50">
          <button
            type="button"
            onClick={() => setBarCollapsed(false)}
            className="px-3.5 py-2 rounded-full bg-[#011c4a]/95 text-[#fde9a7] text-xs font-black border border-[#e5b446]/60 shadow-lg cursor-pointer"
          >
            🎤 단상 브리핑 제어바 열기
          </button>
        </div>
      ) : (
        <header className="sticky top-0 z-50 bg-[#01183d] text-white border-b border-[#e5b446]/45 px-4 py-2.5 shadow-lg">
          <div className="max-w-[96rem] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={onExitToLauncher}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-bold text-blue-100 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                시나리오 홈
              </button>

              {stageButtons.map((sb) => {
                const active = step === sb.id;
                return (
                  <button
                    key={sb.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeStep(sb.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
                      active
                        ? 'brand-gold-btn'
                        : 'bg-white/10 hover:bg-white/20 text-blue-100'
                    }`}
                  >
                    {sb.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-3 py-1 rounded-full text-xs font-black ${
                  isCloudConnected
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-white/12 text-amber-200 border border-amber-300/30'
                }`}
              >
                {isCloudConnected ? '🟢 전 성도 휴대폰 실시간 연동 ON' : '💻 로컬 노트북 시연 모드'}
              </span>

              {/* Projector Screen Zoom Controls */}
              <div
                className="inline-flex items-center gap-1 bg-white/10 border border-white/15 rounded-xl px-1.5 py-1"
                title="대형 스크린 글자·화면 크기 실시간 조절"
              >
                <button
                  type="button"
                  onClick={() => setScreenZoom((z) => Math.max(90, z - 10))}
                  className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/25 text-xs sm:text-sm font-black text-white cursor-pointer"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setScreenZoom(135)}
                  title="기본 대형 스크린 크기(135%)로 복원"
                  className="px-2 py-0.5 text-xs sm:text-sm font-black text-[#fde9a7] tabular-nums cursor-pointer"
                >
                  🔍 {activeSlideZoom}%
                </button>
                <button
                  type="button"
                  onClick={() => setScreenZoom((z) => Math.min(190, z + 10))}
                  className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/25 text-xs sm:text-sm font-black text-white cursor-pointer"
                >
                  A+
                </button>
              </div>

              {!confirmCleanOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmCleanOpen(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-xs sm:text-sm font-black text-white cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  발표 전 0건 클린 리셋
                </button>
              ) : (
                <div className="inline-flex items-center gap-1 bg-rose-950 border border-rose-400 rounded-xl px-2 py-1">
                  <span className="text-xs font-black text-rose-200 px-1">
                    전체 0건 비울까요?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onWipeCleanZeroData();
                      setConfirmCleanOpen(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-black cursor-pointer"
                  >
                    네, 0건 비우기
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCleanOpen(false)}
                    className="px-2 py-1 rounded-lg bg-white/10 text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    취소
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-bold text-[#fde9a7] cursor-pointer"
              >
                {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                전체화면
              </button>

              <button
                type="button"
                onClick={() => setBarCollapsed(true)}
                aria-label="제어바 접기"
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-blue-200 cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* =====================================================================
          STAGE 0: TITLE COVER (시온의 밤 전 성도 이벤트 참여방법 안내)
         ===================================================================== */}
      {step === 'STEP_0_TITLE_COVER' && (
        <section className="flex-1 zion-night-canvas text-white relative flex items-center justify-center px-6 sm:px-14 py-8 overflow-x-hidden overflow-y-auto">
          <div
            style={{ zoom: activeSlideZoom / 100 }}
            className="max-w-5xl w-full mx-auto text-center space-y-6 relative z-20"
          >
            <span className="inline-flex items-center gap-2 px-5 py-2 rounded-full brand-gold-badge text-sm sm:text-base font-black shadow-lg">
              <Sparkles className="w-4 h-4" />
              신 43년(2026) 거제교회 시온의 밤 · 『하나 된 마음, 함께 날다』
            </span>

            <h1 className="text-4xl sm:text-6xl xl:text-7xl font-black leading-[1.16] tracking-tight drop-shadow-[0_6px_24px_rgba(0,0,0,0.45)]">
              시온의 밤 전 성도 이벤트
              <br />
              <span className="text-gold-gradient">참여방법 안내</span>
            </h1>

            <p className="text-base sm:text-2xl text-blue-100 font-bold max-w-3xl mx-auto leading-relaxed">
              어르신부터 어린이까지 누구나 1분 만에 참여할 수 있습니다!
              <br className="hidden sm:block" />
              지금 화면을 보면서 함께 하나씩 따라해 보실까요?
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto pt-2">
              {[
                { num: 'STEP 1', title: 'QR · 링크 접속', sub: '이름 + 전화번호 뒤 4자리' },
                { num: 'STEP 2', title: '올해의 한마디 등불', sub: '작성 즉시 본당 스크린 실시간 송출' },
                { num: 'STEP 3', title: `${yearLabel} 표어 & 공감(♥)`, sub: '표어 맞히고 성도님 글에 하트 누르기' },
              ].map((item) => (
                <div
                  key={item.num}
                  className="bg-[#011638]/80 backdrop-blur-md border-2 border-[#fde9a7]/35 rounded-3xl p-5 text-left space-y-1.5 shadow-xl"
                >
                  <span className="text-xs font-black text-[#fde9a7] tracking-wider">{item.num}</span>
                  <strong className="block text-xl font-black text-white">{item.title}</strong>
                  <p className="text-xs sm:text-sm text-blue-100/85 font-semibold">{item.sub}</p>
                </div>
              ))}
            </div>

            <div className="pt-3 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => onChangeStep('STEP_1_WAITING_QR')}
                className="inline-flex items-center gap-3 px-9 py-4.5 rounded-full brand-gold-btn text-lg sm:text-2xl font-black shadow-[0_14px_36px_rgba(242,199,92,0.4)] hover:scale-[1.03] active:scale-[0.98] transition cursor-pointer"
              >
                다음 : QR코드 화면 보기
                <ArrowRight className="w-6 h-6" />
              </button>
            </div>
          </div>

          <img
            src={CHEONGRANGI_SRC}
            alt="청랑이"
            aria-hidden="true"
            className="hidden lg:block pointer-events-none select-none absolute -bottom-4 left-2 xl:left-6 h-72 lg:h-88 xl:h-[29rem] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.45)] opacity-95 z-10"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt="청순이"
            aria-hidden="true"
            className="hidden lg:block pointer-events-none select-none absolute -bottom-4 right-2 xl:right-6 h-72 lg:h-88 xl:h-[29rem] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.45)] opacity-95 z-10"
          />
        </section>
      )}

      {/* =====================================================================
          STAGE 1: PRE-OPEN WAITING SCREEN + GIANT QR CODE
         ===================================================================== */}
      {step === 'STEP_1_WAITING_QR' && (
        <section className="flex-1 zion-night-canvas text-white relative flex items-center justify-center px-6 sm:px-12 py-6 overflow-x-hidden overflow-y-auto">
          <div
            style={{ zoom: activeSlideZoom / 100 }}
            className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-20"
          >
            <div className="lg:col-span-7 space-y-5 text-center lg:text-left">
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full brand-gold-badge text-xs sm:text-base font-black">
                <Clock className="w-4 h-4" />
                전날 링크 배포 시 보여질 대기화면 · 12.31 AM 06:00 OPEN
              </span>

              <h1 className="text-3xl sm:text-5xl xl:text-6xl font-black leading-[1.15]">
                새벽 6시부터
                <br />
                <span className="text-gold-gradient">『하나 된 마음, 함께 날다』</span>
                <br />
                소통 공간이 열립니다
              </h1>

              <div className="bg-[#011536]/80 backdrop-blur-md rounded-3xl p-5 sm:p-6 border border-[#fde9a7]/35 space-y-3 text-left max-w-xl mx-auto lg:mx-0">
                <div className="flex items-center justify-between pb-2.5 border-b border-white/12">
                  <span className="text-sm sm:text-base text-blue-200 font-bold">⏰ 당일 참여 시간</span>
                  <strong className="text-base sm:text-xl font-black text-[#fde9a7]">
                    12월 31일 오전 06:00 ~ 밤 23:00
                  </strong>
                </div>
                <div className="flex items-center justify-between pb-2.5 border-b border-white/12">
                  <span className="text-sm sm:text-base text-blue-200 font-bold">🔗 접속 방법</span>
                  <strong className="text-sm sm:text-lg font-black text-white">
                    공지방 링크 터치 또는 본당 QR코드 스캔
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm sm:text-base text-blue-200 font-bold">⏳ 오픈 카운트다운</span>
                  <time className="text-lg sm:text-2xl font-black text-[#fde9a7] tabular-nums">
                    {timers.openCountdownText}
                  </time>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center">
              <div className="bg-white text-[#0b1933] rounded-[2.5rem] p-6 sm:p-7 shadow-2xl border-4 border-[#f2c75c] text-center space-y-3.5 max-w-md w-full">
                <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#eef3fb] text-[#03317b] font-black text-sm">
                  <QrCode className="w-4 h-4" />
                  지금 스마트폰 카메라로 찍어보세요!
                </span>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="현장 따라하기 접속 QR코드"
                    className="w-64 sm:w-72 h-auto mx-auto rounded-2xl"
                  />
                )}
                <p className="text-xs sm:text-sm font-extrabold text-slate-600 leading-snug">
                  공지가 많아 링크를 못 찾으실 때도
                  <br />
                  <strong className="text-[#03317b]">이 QR코드로 똑같이 바로 입장</strong>하실 수 있습니다!
                </p>
              </div>
            </div>
          </div>

          <img
            src={CHEONGRANGI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none select-none absolute -bottom-4 left-0 xl:left-4 h-68 lg:h-80 xl:h-[26rem] w-auto drop-shadow-[0_16px_32px_rgba(0,0,0,0.42)] opacity-95 z-10"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none select-none absolute -bottom-4 right-0 xl:right-4 h-68 lg:h-80 xl:h-[26rem] w-auto drop-shadow-[0_16px_32px_rgba(0,0,0,0.42)] opacity-95 z-10"
          />
        </section>
      )}

      {/* =====================================================================
          STAGE 2: EXACT REAL MEMBER PORTAL (로그인 예시 → 한마디/등불 → 표어 이동 → 공감)
         ===================================================================== */}
      {step === 'STEP_2_REAL_MEMBER_INPUT' && (
        <div className="flex-1 flex flex-col">
          <div className="bg-[#eef4ff] border-b border-[#03317b]/15 px-4 py-2.5">
            <div className="max-w-[92rem] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-base font-extrabold text-[#03317b]">
              <span>
                🎤 시연 순서: ① 이름·전화 뒷 4자리 입력 → ② 한마디 작성·실시간 등불 확인 → ③ [표어 작성] 버튼 이동·입력 → ④ 서로 표어 보기 &amp; 공감(♥)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChangeStep('STEP_3_LANTERN_PROJECTOR')}
                  className="px-3.5 py-1.5 rounded-full bg-[#03317b] text-[#fde9a7] text-xs sm:text-sm font-black hover:bg-[#053f9e] cursor-pointer"
                >
                  등불 전체화면 보기 ▶
                </button>
                <button
                  type="button"
                  onClick={() => onChangeStep('STEP_4_MOTTO_PROJECTOR')}
                  className="px-3.5 py-1.5 rounded-full bg-rose-600 text-white text-xs sm:text-sm font-black hover:bg-rose-500 cursor-pointer"
                >
                  표어·공감 전체화면 ▶
                </button>
              </div>
            </div>
          </div>
          <div className="flex-1 flex flex-col justify-center py-2">
            <div style={{ zoom: activeSlideZoom / 100 }} className="w-full">
              {realMemberPortalNode}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          STAGE 3: LIVE INCOMING LANTERN WALL (성도님들 한마디 실시간 생성 화면!)
         ===================================================================== */}
      {step === 'STEP_3_LANTERN_PROJECTOR' && (
        <section className="flex-1 zion-night-canvas text-white relative flex flex-col justify-between px-6 sm:px-10 py-6 overflow-x-hidden overflow-y-auto">
          <div
            style={{ zoom: activeSlideZoom / 100 }}
            className="max-w-7xl mx-auto w-full flex flex-wrap items-center justify-between gap-4 relative z-20"
          >
            <div>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full brand-gold-badge text-xs sm:text-sm font-black">
                <Sparkles className="w-3.5 h-3.5" />
                실시간 한마디 등불 프로젝터 화면
              </span>
              <h1 className="font-jua text-3xl sm:text-5xl text-white mt-2">
                거제교회 한 해를 돌아보며 <span className="text-gold-gradient">한마디!</span>
              </h1>
            </div>

            <div className="flex items-center gap-4 bg-[#011638]/85 border border-[#fde9a7]/40 rounded-3xl px-5 py-3 shadow-xl">
              <div>
                <span className="text-xs font-bold text-blue-200 block">실시간 도착한 등불</span>
                <strong className="text-2xl sm:text-3xl font-black text-[#fde9a7]">
                  현재 {visibleMessages.length}개
                </strong>
              </div>
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="참여 QR"
                  className="w-16 h-16 rounded-xl bg-white p-1 border-2 border-[#f2c75c]"
                />
              )}
            </div>
          </div>

          <div
            style={{ zoom: activeSlideZoom / 100 }}
            className="max-w-7xl mx-auto w-full flex-1 flex flex-col justify-center py-4 relative z-20"
          >
            {visibleMessages.length === 0 ? (
              <div className="max-w-2xl mx-auto text-center bg-[#011638]/75 backdrop-blur-md border-2 border-dashed border-[#fde9a7]/45 rounded-[2.5rem] p-10 sm:p-14 space-y-4">
                <div className="flex items-center justify-center gap-6">
                  <img src={CHEONGRANGI_SRC} alt="" className="h-28 w-auto" />
                  <img src={CHEONGSUNI_SRC} alt="" className="h-28 w-auto" />
                </div>
                <h2 className="font-jua text-2xl sm:text-4xl text-[#fde9a7]">
                  첫 번째 따뜻한 한마디 등불을 기다리고 있습니다! ✨
                </h2>
                <p className="text-sm sm:text-lg text-blue-100 font-semibold">
                  스마트폰에서 [한마디 등불 작성하기 → 최종 확정하기]를 누르시면 이 화면에 즉시 등불이 떠오릅니다!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 max-h-[64dvh] overflow-y-auto pr-1">
                {visibleMessages.map((p, idx) => {
                  const m = p.message!;
                  const txt = m.editedText ?? m.text;
                  const th = STICKER_THEMES[m.theme] || STICKER_THEMES.butter;
                  const fn = STICKER_FONTS[m.font] || STICKER_FONTS.gaegu;
                  return (
                    <article
                      key={p.id}
                      className={`p-5 rounded-2xl border-2 shadow-xl flex flex-col justify-between min-h-[164px] rescued-winner-pop ${th.cardBg} ${th.cardBorder} ${
                        idx === 0 ? 'ring-4 ring-emerald-400' : ''
                      }`}
                    >
                      {idx === 0 && (
                        <span className="self-start px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-black mb-1">
                          방금 도착 ✨
                        </span>
                      )}
                      <p
                        className={`${fn.className} ${getAdaptiveStickerSizeClass(
                          m.font,
                          txt.length,
                          'projectorGrid'
                        )} ${th.textColor} quote-balanced text-center my-auto`}
                      >
                        {formatKoreanText(txt)}
                      </p>
                      <span
                        className={`${fn.className} text-sm ${th.subTextColor} text-right whitespace-nowrap mt-3`}
                      >
                        {formatAuthorSignature(p.department, p.name)}
                      </span>
                    </article>
                  );
                })}
              </div>
            )}

            {/* 4.2s Center Spotlight Popup when a new lantern arrives */}
            {latestLanternSpotlight?.message && (() => {
              const m = latestLanternSpotlight.message;
              const txt = m.editedText ?? m.text;
              const th = STICKER_THEMES[m.theme] || STICKER_THEMES.butter;
              const fn = STICKER_FONTS[m.font] || STICKER_FONTS.gaegu;
              return (
                <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#010e26]/65 backdrop-blur-xs">
                  <div
                    className={`relative max-w-3xl w-full rounded-[2.5rem] p-8 sm:p-11 border-4 shadow-2xl rescued-winner-pop ${th.cardBg} ${th.cardBorder}`}
                  >
                    <div className="absolute -top-5 left-1/2 -translate-x-1/2 px-6 py-1.5 rounded-full brand-gold-badge text-sm sm:text-base font-black shadow-xl whitespace-nowrap">
                      🏮 방금 도착한 성도님의 한마디 등불!
                    </div>
                    <img
                      src={CHEONGSUNI_PEEK_SRC}
                      alt=""
                      className="hidden sm:block absolute -top-14 right-8 h-20 w-auto"
                    />
                    <p
                      className={`${fn.className} text-3xl sm:text-5xl ${th.textColor} quote-balanced text-center py-4`}
                    >
                      “{formatKoreanText(txt)}”
                    </p>
                    <p className={`${fn.className} text-xl sm:text-2xl ${th.subTextColor} text-right`}>
                      {formatAuthorSignature(
                        latestLanternSpotlight.department,
                        latestLanternSpotlight.name
                      )}
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* =====================================================================
          STAGE 4: LIVE INCOMING MOTTO & EMPATHY WALL (성함·점수 비공개 · 실시간 표어 보드!)
         ===================================================================== */}
      {step === 'STEP_4_MOTTO_PROJECTOR' && (
        <section className="flex-1 zion-night-canvas text-white relative flex flex-col justify-between px-6 sm:px-10 py-6 overflow-x-hidden overflow-y-auto">
          <div
            style={{ zoom: activeSlideZoom / 100 }}
            className="max-w-7xl mx-auto w-full flex flex-wrap items-center justify-between gap-4 relative z-20"
          >
            <div>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full brand-gold-badge text-xs sm:text-sm font-black">
                <Users className="w-3.5 h-3.5" />
                성도 개인 휴대폰 화면도 동일하게 여기까지 공개! (실명·채점 순위 비공개)
              </span>
              <h1 className="font-jua text-3xl sm:text-5xl text-white mt-2">
                서로 쓴 <span className="text-gold-gradient">{yearLabel} 예상 표어 보기 &amp; 공감(❤️)</span>
              </h1>
            </div>

            <div className="flex items-center gap-4 bg-[#011638]/85 border border-[#fde9a7]/40 rounded-3xl px-5 py-3 shadow-xl">
              <div>
                <span className="text-xs font-bold text-blue-200 block">실시간 도착 예상 표어</span>
                <strong className="text-2xl sm:text-3xl font-black text-[#fde9a7]">
                  현재 {visibleMottos.length}건
                </strong>
              </div>
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="참여 QR"
                  className="w-16 h-16 rounded-xl bg-white p-1 border-2 border-[#f2c75c]"
                />
              )}
            </div>
          </div>

          <div
            style={{ zoom: activeSlideZoom / 100 }}
            className="max-w-7xl mx-auto w-full flex-1 flex flex-col justify-center py-4 relative z-20"
          >
            {visibleMottos.length === 0 ? (
              <div className="max-w-2xl mx-auto text-center bg-[#011638]/75 backdrop-blur-md border-2 border-dashed border-[#fde9a7]/45 rounded-[2.5rem] p-10 sm:p-14 space-y-4">
                <img src={CHEONGRANGI_AWARD_SRC} alt="" className="h-32 w-auto mx-auto" />
                <h2 className="font-jua text-2xl sm:text-4xl text-[#fde9a7]">
                  첫 번째 {yearLabel} 신천지 예상 표어를 기다리고 있습니다! 🔮
                </h2>
                <p className="text-sm sm:text-lg text-blue-100 font-semibold">
                  스마트폰에서 예상 표어를 제출하거나 마음에 드는 표어에 공감(❤️)을 눌러보세요!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 max-h-[64dvh] overflow-y-auto pr-1">
                {visibleMottos.map((p, idx) => {
                  const motto = p.motto!;
                  const badge = DEPARTMENT_BADGE_STYLES[p.department];
                  const cleanMotto = stripYearPrefix(motto.rawText);
                  return (
                    <article
                      key={p.id}
                      className={`bg-white text-[#0b1933] rounded-3xl p-5 border-2 border-[#e5b446] shadow-xl flex flex-col justify-between gap-3 rescued-winner-pop ${
                        idx === 0 ? 'ring-4 ring-emerald-400' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-3 py-1 rounded-full text-xs sm:text-sm font-black border ${badge.bg} ${badge.text} ${badge.border}`}
                        >
                          {p.department}
                        </span>
                        {(() => {
                          const liked = Boolean(motto.likedByMe);
                          return (
                            <button
                              type="button"
                              onClick={() => onToggleLikeMotto?.(p.id)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs sm:text-sm font-black transition cursor-pointer active:scale-95 ${
                                liked
                                  ? 'bg-rose-600 border-rose-600 text-white shadow-md'
                                  : 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                              }`}
                            >
                              <Heart
                                className={`w-4 h-4 ${
                                  liked ? 'fill-current text-white' : 'fill-current text-rose-500'
                                }`}
                              />
                              공감 {motto.likes || 0}
                            </button>
                          );
                        })()}
                      </div>

                      <p
                        className={`font-jua ${getAdaptiveMottoSizeClass(
                          cleanMotto.length,
                          'card'
                        )} text-[#03317b] quote-balanced py-1`}
                      >
                        “{formatKoreanText(cleanMotto)}”
                      </p>

                      <div className="text-[11px] font-bold text-slate-400 flex items-center justify-between pt-2 border-t border-slate-100">
                        <span>실명·채점 순위는 송구영신예배 본당 발표</span>
                        {idx === 0 && (
                          <span className="text-emerald-700 font-black">NEW 방금 등록 ✨</span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* 3.8s Center Spotlight Popup when a new motto arrives */}
            {latestMottoSpotlight?.motto && (
              <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#010e26]/65 backdrop-blur-xs">
                <div className="relative max-w-3xl w-full bg-white text-[#0b1933] rounded-[2.5rem] p-8 sm:p-12 border-4 border-[#f2c75c] shadow-2xl text-center space-y-4 rescued-winner-pop">
                  <div className="absolute -top-5 left-1/2 -translate-x-1/2 px-6 py-1.5 rounded-full brand-gold-badge text-sm sm:text-base font-black shadow-xl whitespace-nowrap">
                    🔮 방금 새로운 예상 표어가 도착했습니다!
                  </div>
                  <span className="inline-block px-5 py-1.5 rounded-full bg-[#03317b] text-[#fde9a7] text-lg sm:text-2xl font-black">
                    {latestMottoSpotlight.department} 성도님
                  </span>
                  <p className="font-jua text-3xl sm:text-5xl text-[#03317b] quote-balanced py-2">
                    “{formatKoreanText(stripYearPrefix(latestMottoSpotlight.motto.rawText))}”
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* =====================================================================
          STAGE 5: SCORING CRITERIA & MAIN EVENT SCHEDULE CLOSING SLIDE
         ===================================================================== */}
      {step === 'STEP_5_CRITERIA_CLOSING' && (
        <section className="flex-1 zion-night-canvas text-white relative flex items-center justify-center px-6 sm:px-12 py-6 overflow-x-hidden overflow-y-auto">
          <div
            style={{ zoom: activeSlideZoom / 100 }}
            className="max-w-6xl w-full mx-auto space-y-5 relative z-20"
          >
            <div className="text-center space-y-2">
              <span className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full brand-gold-badge text-xs sm:text-base font-black">
                <CheckCircle2 className="w-4 h-4" />
                리허설 참여 완료 · {yearLabel} 신천지 표어 채점 기준 및 본 행사 안내
              </span>
              <h1 className="text-3xl sm:text-5xl font-black text-white">
                <span className="text-gold-gradient">{yearLabel} 신천지 표어</span> 100점 정밀 채점 기준
              </h1>
              <p className="text-sm sm:text-xl text-blue-100 font-semibold">
                앞에 ‘{yearLabel}’을 적으셔도 자동 제외 후 본문만 공정하게 채점되며, 무작위 단어 나열은 감점됩니다!
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  pct: '45점',
                  title: '1. 핵심 단어 일치',
                  desc: '공식 표어에 포함된 핵심 키워드가 정확히 들어갔는지 평가합니다.',
                },
                {
                  pct: '25점',
                  title: '2. 단어 배열 어순',
                  desc: '핵심 단어들이 공식 표어와 동일한 순서로 자연스럽게 배열되었는지 봅니다.',
                },
                {
                  pct: '15점',
                  title: '3. 조사 · 음절 정확도',
                  desc: '‘~의, ~와, ~으로’ 등 조사와 전체 글자 구성의 정밀도를 채점합니다.',
                },
                {
                  pct: '15점',
                  title: '4. 띄어쓰기 정확도',
                  desc: '동점자 변별을 위해 공식 표어의 띄어쓰기 일치 여부까지 정밀 반영합니다.',
                },
              ].map((c) => (
                <div
                  key={c.title}
                  className="bg-[#011638]/85 backdrop-blur-md border-2 border-[#fde9a7]/40 rounded-3xl p-5 sm:p-6 space-y-2 shadow-xl"
                >
                  <span className="inline-block px-3.5 py-1 rounded-full brand-gold-badge text-lg sm:text-2xl font-black">
                    {c.pct}
                  </span>
                  <h2 className="text-lg sm:text-xl font-black text-[#fde9a7] pt-1">
                    {c.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed font-medium">
                    {c.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="brand-royal-hero rounded-3xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-5 text-left">
              <div className="bg-white/10 rounded-2xl p-4 border border-white/15 space-y-1">
                <span className="text-xs font-extrabold text-[#fde9a7]">📅 본 행사 오픈 일정</span>
                <strong className="text-lg sm:text-2xl font-black text-white block">
                  12월 31일 06:00 ~ 23:00
                </strong>
                <p className="text-xs text-blue-100">
                  전날 공지 링크 배포 · 온종일 한마디·표어 구경 가능
                </p>
              </div>

              <div className="bg-white/10 rounded-2xl p-4 border border-white/15 space-y-1">
                <span className="text-xs font-extrabold text-[#fde9a7]">🔮 정밀 채점 본상</span>
                <strong className="text-lg sm:text-2xl font-black text-white block">
                  1위 ‘{MOTTO_PROPHET_TITLE}’ 외 시상
                </strong>
                <p className="text-xs text-blue-100">
                  송구영신예배 현장 참석 본인 한정 (불참 시 차순위 승계!)
                </p>
              </div>

              <div className="bg-white/10 rounded-2xl p-4 border border-white/15 space-y-1">
                <span className="text-xs font-extrabold text-rose-200">💓 성도 실시간 공감상</span>
                <strong className="text-lg sm:text-2xl font-black text-white block">
                  ‘{MOTTO_EMPATHY_TITLE}’
                </strong>
                <p className="text-xs text-blue-100">
                  성도님들이 하루 종일 눌러주신 공감(❤️) 100% 순위 시상!
                </p>
              </div>
            </div>
          </div>

          <img
            src={CHEONGRANGI_AWARD_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none select-none absolute -bottom-4 left-0 xl:left-4 h-64 lg:h-76 xl:h-[25rem] w-auto drop-shadow-[0_16px_32px_rgba(0,0,0,0.42)] z-10"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none select-none absolute -bottom-4 right-0 xl:right-4 h-64 lg:h-76 xl:h-[25rem] w-auto drop-shadow-[0_16px_32px_rgba(0,0,0,0.42)] z-10"
          />
        </section>
      )}

      {/* Remote-Desktop Friendly Floating Up/Down Scroll + Next/Prev Step Controls */}
      <div className="fixed bottom-5 right-5 z-40 flex items-center gap-2 bg-[#011638]/94 backdrop-blur-md border-2 border-[#fde9a7]/50 rounded-full p-2 shadow-2xl">
        <button
          type="button"
          onClick={() => scrollPageBy(-420)}
          title="화면 위로 스크롤"
          className="px-3.5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-blue-100 text-sm font-black cursor-pointer"
        >
          ▲ 위
        </button>
        <button
          type="button"
          onClick={() => scrollPageBy(420)}
          title="화면 아래로 스크롤"
          className="px-3.5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-[#fde9a7] text-sm font-black cursor-pointer"
        >
          ▼ 아래
        </button>
        {step !== 'STEP_0_TITLE_COVER' && prevStep && (
          <button
            type="button"
            onClick={() => onChangeStep(prevStep.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-blue-100 text-sm font-black cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            이전
          </button>
        )}
        {step !== 'STEP_0_TITLE_COVER' && nextStep && (
          <button
            type="button"
            onClick={() => onChangeStep(nextStep.id)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full brand-gold-btn text-sm sm:text-base font-black shadow-md cursor-pointer"
          >
            다음 : {nextStep.label.replace(/^[①-⑥]\s*/, '')}
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
