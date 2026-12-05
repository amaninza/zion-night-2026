import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Award,
  Flame,
  Maximize,
  Minimize,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Trophy,
  Tv,
  X,
} from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_PEEK_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import { DEPARTMENT_BADGE_STYLES, STICKER_FONTS, STICKER_THEMES } from '../lib/styles';
import type { ParticipantRecord, RankedMottoEntry } from '../lib/types';

interface BroadcastProjectorViewProps {
  yearLabel: string;
  officialAnswer: string;
  participants: ParticipantRecord[];
  rankedEntries: RankedMottoEntry[];
  joinUrl: string;
  onExit: () => void;
}

type BroadcastScene =
  | 'SCENE_1_OPENING'
  | 'SCENE_2_LANTERN_WALL'
  | 'SCENE_3_SCORE_AWARD'
  | 'SCENE_4_ELECTION_RACE';

export const BroadcastProjectorView: React.FC<BroadcastProjectorViewProps> = ({
  yearLabel,
  officialAnswer,
  participants,
  rankedEntries,
  joinUrl,
  onExit,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<BroadcastScene>('SCENE_1_OPENING');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  // ---------------------------------------------------------------------------
  // QR generation for Scene 1 Opening Screen
  // ---------------------------------------------------------------------------
  useEffect(() => {
    QRCode.toDataURL(joinUrl || window.location.href, {
      width: 340,
      margin: 2,
      color: { dark: '#03317b', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [joinUrl]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await stageRef.current?.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  // ---------------------------------------------------------------------------
  // SCENE 2: Live Floating Lantern Wall & Auto-Spotlight
  // ---------------------------------------------------------------------------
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

  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [autoSpotlight, setAutoSpotlight] = useState(true);
  const [newArrivalFlash, setNewArrivalFlash] = useState(false);

  useEffect(() => {
    if (scene !== 'SCENE_2_LANTERN_WALL' || !autoSpotlight || visibleMessages.length === 0) return;
    const timer = window.setInterval(() => {
      setSpotlightIdx((prev) => (prev + 1) % visibleMessages.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [scene, autoSpotlight, visibleMessages.length]);

  const triggerNewLanternArrival = () => {
    setNewArrivalFlash(true);
    setSpotlightIdx((prev) => (prev + 1) % Math.max(1, visibleMessages.length));
    window.setTimeout(() => setNewArrivalFlash(false), 1800);
  };

  // ---------------------------------------------------------------------------
  // SCENE 3: Official Score Award — Slot/Whirlwind Draw Animation!
  // ---------------------------------------------------------------------------
  const [awardCutoffCount, setAwardCutoffCount] = useState<number>(3); // TOP 1 / 3 / 5 / 10
  const [drawPhase, setDrawPhase] = useState<'IDLE' | 'ROLLING' | 'REVEALED'>('IDLE');
  const [rollingMottoIdx, setRollingMottoIdx] = useState(0);
  const [currentTargetIdx, setCurrentTargetIdx] = useState<number>(2); // e.g. start from #3 -> #2 -> #1!
  const [revealedIndices, setRevealedIndices] = useState<number[]>([]);

  const topWinners = useMemo(
    () => rankedEntries.slice(0, Math.min(awardCutoffCount, rankedEntries.length)),
    [rankedEntries, awardCutoffCount]
  );

  const startSlotDraw = (winnerIndex: number) => {
    if (!topWinners[winnerIndex]) return;
    setCurrentTargetIdx(winnerIndex);
    setDrawPhase('ROLLING');

    let ticks = 0;
    const interval = window.setInterval(() => {
      ticks++;
      setRollingMottoIdx((prev) => (prev + 1) % Math.max(1, rankedEntries.length));
      if (ticks >= 26) {
        window.clearInterval(interval);
        setDrawPhase('REVEALED');
        setRevealedIndices((prev) =>
          prev.includes(winnerIndex) ? prev : [...prev, winnerIndex]
        );
      }
    }, 85);
  };

  const resetScene3 = (newCutoff?: number) => {
    const cut = newCutoff ?? awardCutoffCount;
    setDrawPhase('IDLE');
    setRevealedIndices([]);
    setCurrentTargetIdx(Math.max(0, Math.min(cut, rankedEntries.length) - 1));
  };

  // ---------------------------------------------------------------------------
  // SCENE 4: Election Broadcast Style Popular / Wacky Motto Lead-Change Race!
  // ---------------------------------------------------------------------------
  const [electionCutoff, setElectionCutoff] = useState<number>(5); // 회의에서 결정할 수상 인원 수!
  const [countingPct, setCountingPct] = useState<number>(0); // 0 ~ 100% 개표율
  const [raceRunning, setRaceRunning] = useState(false);
  const [spotlightFunnyEntry, setSpotlightFunnyEntry] = useState<RankedMottoEntry | null>(null);

  // Top 10 popular/wacky motto candidates for the Election Race
  const electionCandidates = useMemo(() => {
    const pool = [...rankedEntries]
      .sort((a, b) => {
        const scoreA = (a.pastorStarred ? 18 : 0) + a.likes * 2;
        const scoreB = (b.pastorStarred ? 18 : 0) + b.likes * 2;
        return scoreB - scoreA;
      })
      .slice(0, 8);
    return pool;
  }, [rankedEntries]);

  useEffect(() => {
    if (!raceRunning) return;
    const timer = window.setInterval(() => {
      setCountingPct((prev) => {
        const next = Math.min(100, Number((prev + 1.25).toFixed(2)));
        if (next >= 100) {
          setRaceRunning(false);
        }
        return next;
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, [raceRunning]);

  // Dramatic deterministic lead-swapping curve as countingPct goes 0 -> 100!
  const liveElectionStandings = useMemo(() => {
    const progress = countingPct / 100;
    const computed = electionCandidates.map((cand, baseIdx) => {
      const finalVotes = Math.max(12, cand.likes * 3 + (cand.pastorStarred ? 15 : 0));
      // Out-of-phase sinusoidal surges during 10%~88% so candidates overtake each other dramatically!
      const surgeWave =
        progress === 0
          ? 0
          : progress >= 1
          ? 1
          : Math.min(
              1.12,
              Math.max(
                0.06,
                progress +
                  Math.sin(progress * Math.PI * 3.2 + baseIdx * 1.65) *
                    0.26 *
                    (1 - progress * 0.85) +
                  (baseIdx >= 3 ? Math.sin(progress * Math.PI) * 0.18 : 0)
              )
            );
      const currentVotes = Math.round(finalVotes * surgeWave);
      return {
        ...cand,
        finalVotes,
        currentVotes,
        baseIdx,
      };
    });

    computed.sort((a, b) => b.currentVotes - a.currentVotes || a.baseIdx - b.baseIdx);
    return computed;
  }, [electionCandidates, countingPct]);

  const maxElectionVotes = Math.max(
    1,
    ...liveElectionStandings.map((c) => Math.max(c.currentVotes, c.finalVotes))
  );

  return (
    <div
      ref={stageRef}
      className="min-h-[calc(100dvh-3rem)] bg-[#010e26] text-white flex flex-col justify-between relative overflow-hidden select-none"
    >
      {/* Top Broadcast Switcher Bar (Operator Controls for Projector) */}
      <header className="relative z-40 bg-[#010b1f]/90 backdrop-blur-md border-b border-white/10 px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-black tracking-wider">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              PROJECTOR LIVE
            </span>
            <span className="text-xs font-bold text-blue-200 hidden sm:inline">
              방송실 프로젝터 16:9 송출 연출 샘플
            </span>
          </div>

          {/* 4 Broadcast Scene Tabs */}
          <nav aria-label="프로젝터 연출 장면 전환" className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'SCENE_1_OPENING', label: '1. 오프닝 배경·QR' },
                { id: 'SCENE_2_LANTERN_WALL', label: '2. 실시간 한마디 등불월' },
                { id: 'SCENE_3_SCORE_AWARD', label: '3. 본상 추첨 시상식' },
                { id: 'SCENE_4_ELECTION_RACE', label: '4. 개표방송 인기·이색 레이스' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScene(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  scene === tab.id
                    ? 'brand-gold-badge'
                    : 'bg-white/8 hover:bg-white/15 text-blue-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-[#fde9a7] cursor-pointer"
            >
              {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
              {isFullscreen ? '전체화면 해제' : '프로젝터 전체화면'}
            </button>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-600/60 text-xs font-bold text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              닫기
            </button>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* SCENE 1: OPENING AMBIENT WALLPAPER + LIVE QR & COUNTER                */}
      {/* ===================================================================== */}
      {scene === 'SCENE_1_OPENING' && (
        <section className="flex-1 zion-night-canvas relative flex items-center justify-center p-6 sm:p-12 overflow-hidden">
          <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-20">
            <div className="lg:col-span-7 space-y-5 text-center lg:text-left">
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full brand-gold-badge text-xs sm:text-sm font-black tracking-wide">
                <Sparkles className="w-4 h-4" />
                2026 YEAR-END ZION NIGHT · 거제교회
              </span>

              <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.12]">
                별빛으로 수놓는
                <br />
                <span className="text-gold-gradient">신 43년 시온의 밤</span>
              </h1>

              <p className="text-base sm:text-xl text-blue-100/90 leading-relaxed font-medium max-w-xl mx-auto lg:mx-0">
                스마트폰으로 화면의 QR코드를 스캔해
                <br />
                <strong>올해의 감사 한마디 등불</strong>과 <strong>{yearLabel} 예상 표어</strong>를 남겨주세요!
              </p>

              <div className="inline-flex items-center gap-4 bg-[#011538]/75 backdrop-blur-md border border-[#fde9a7]/35 rounded-2xl px-6 py-4">
                <div>
                  <span className="text-xs font-bold text-blue-200 block">실시간 참여 성도</span>
                  <strong className="text-2xl sm:text-3xl font-black text-[#fde9a7]">
                    {participants.length}명 참여 중
                  </strong>
                </div>
                <div className="w-px h-10 bg-white/15" />
                <div>
                  <span className="text-xs font-bold text-blue-200 block">입력 마감 시각</span>
                  <strong className="text-xl sm:text-2xl font-black text-white">23:55 마감</strong>
                </div>
              </div>
            </div>

            {/* Large Scan QR Card for Sanctuary Audience */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="bg-white/95 text-[#0b1933] rounded-[2.25rem] p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.55)] border-2 border-[#f2c75c] text-center space-y-3 max-w-sm w-full">
                <span className="inline-block px-3.5 py-1 rounded-full bg-[#eef3fb] text-[#03317b] font-extrabold text-xs">
                  📱 카메라로 스캔하여 바로 입장
                </span>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="현장 참여 QR코드"
                    className="w-52 sm:w-60 h-auto mx-auto rounded-2xl"
                  />
                )}
                <p className="font-extrabold text-sm sm:text-base text-[#03317b]">
                  1인 1회 확정 · 송구영신예배 현장 시상
                </p>
              </div>
            </div>
          </div>

          {/* Left & Right Giant Mascots */}
          <img
            src={CHEONGRANGI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden xl:block pointer-events-none absolute -bottom-6 left-4 h-72 w-auto opacity-95 drop-shadow-2xl z-10 mascot-bob"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden xl:block pointer-events-none absolute -bottom-6 right-4 h-72 w-auto opacity-95 drop-shadow-2xl z-10 mascot-bob"
            style={{ animationDelay: '1.1s' }}
          />
        </section>
      )}

      {/* ===================================================================== */}
      {/* SCENE 2: LIVE FLOATING LANTERN WALL WITH AUTO-SPOTLIGHT               */}
      {/* ===================================================================== */}
      {scene === 'SCENE_2_LANTERN_WALL' && (
        <section className="flex-1 zion-night-canvas relative flex flex-col justify-between p-5 sm:p-8 overflow-hidden">
          {/* Top Subtle Background Title + Operator Mini Trigger */}
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 max-w-7xl mx-auto w-full">
            <div>
              <span className="text-xs font-extrabold tracking-widest text-[#fde9a7] uppercase">
                LIVE MESSAGE LANTERNS · 총 {visibleMessages.length}개의 등불
              </span>
              <h1 className="font-jua text-2xl sm:text-4xl text-white">
                거제교회 한 해를 돌아보며 <span className="text-gold-gradient">한마디!</span>
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={triggerNewLanternArrival}
                className="px-3.5 py-2 rounded-xl brand-gold-btn text-xs font-extrabold cursor-pointer"
              >
                ✨ 새 등불 도착 연출 시연
              </button>
              <button
                type="button"
                onClick={() => setAutoSpotlight((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-xs font-bold text-white cursor-pointer"
              >
                {autoSpotlight ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {autoSpotlight ? '자동 클로즈업 중' : '일시정지됨'}
              </button>
            </div>
          </div>

          {/* Center Spotlighted Lantern Card + Background Cloud */}
          <div className="relative flex-1 flex items-center justify-center my-4">
            {/* Ambient Background Mini Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3.5 opacity-35 scale-95 pointer-events-none max-w-7xl w-full">
              {visibleMessages.slice(0, 18).map((p) => {
                const m = p.message!;
                const th = STICKER_THEMES[m.theme] || STICKER_THEMES.butter;
                const fn = STICKER_FONTS[m.font] || STICKER_FONTS.gaegu;
                return (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl border ${th.cardBg} ${th.cardBorder} min-h-[105px] flex flex-col justify-between`}
                  >
                    <p className={`${fn.className} text-sm ${th.textColor} line-clamp-2 text-center`}>
                      {m.editedText ?? m.text}
                    </p>
                    <span className={`${fn.className} text-xs ${th.subTextColor} text-right`}>
                      - {p.department} {p.name}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Foreground Featured Spotlight Lantern Card! */}
            {visibleMessages[spotlightIdx] && (() => {
              const p = visibleMessages[spotlightIdx];
              const m = p.message!;
              const th = STICKER_THEMES[m.theme] || STICKER_THEMES.butter;
              const fn = STICKER_FONTS[m.font] || STICKER_FONTS.gaegu;

              return (
                <div
                  key={`${p.id}-${spotlightIdx}`}
                  className={`absolute z-30 max-w-xl w-[92%] rounded-[2rem] p-6 sm:p-9 border-3 shadow-[0_24px_80px_rgba(0,0,0,0.75),0_0_60px_rgba(253,233,167,0.38)] transition-all duration-500 ${
                    th.cardBg
                  } ${th.cardBorder} ${newArrivalFlash ? 'scale-105 ring-4 ring-[#fde9a7]' : 'scale-100'}`}
                >
                  {newArrivalFlash && (
                    <span className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full brand-gold-badge text-xs font-black shadow-lg">
                      🏮 방금 새로운 감사 등불이 떠올랐습니다!
                    </span>
                  )}
                  <img
                    src={CHEONGSUNI_PEEK_SRC}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-14 right-8 h-20 w-auto drop-shadow-lg"
                  />

                  <div className={`rounded-2xl border ${th.innerBorder} p-6 sm:p-8 space-y-5`}>
                    <p
                      className={`${fn.className} text-2xl sm:text-4xl leading-snug ${th.textColor} text-center`}
                    >
                      “{m.editedText ?? m.text}”
                    </p>
                    <p
                      className={`${fn.className} text-lg sm:text-2xl ${th.subTextColor} text-right`}
                    >
                      - {p.department} {p.name}
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SCENE 3: HIGH-SCORE MOTTO WHIRLWIND / SLOT CHARACTER AWARD SHOW       */}
      {/* ===================================================================== */}
      {scene === 'SCENE_3_SCORE_AWARD' && (
        <section className="flex-1 zion-night-canvas relative flex flex-col justify-between p-5 sm:p-8 overflow-hidden">
          {/* Top Award Control Header */}
          <div className="max-w-6xl mx-auto w-full flex flex-wrap items-center justify-between gap-3 relative z-20">
            <div>
              <span className="text-xs font-extrabold text-[#fde9a7] tracking-wider uppercase">
                OFFICIAL MOTTO AWARD · {yearLabel} 공식 표어: “{officialAnswer}”
              </span>
              <h1 className="text-2xl sm:text-4xl font-black text-white mt-0.5">
                {yearLabel} 표어를 맞춰라! <span className="text-gold-gradient">영광의 수상자 발표</span>
              </h1>
            </div>

            {/* Configurable Winner Cutoff Selector (회의 결과에 맞춰 조정 가능!) */}
            <div className="flex items-center gap-2 bg-[#011538]/80 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/15">
              <span className="text-xs font-bold text-blue-200">시상 인원:</span>
              {[1, 3, 5, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setAwardCutoffCount(n);
                    resetScene3(n);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                    awardCutoffCount === n
                      ? 'brand-gold-badge'
                      : 'text-blue-100 hover:bg-white/10'
                  }`}
                >
                  TOP {n}
                </button>
              ))}
              <button
                type="button"
                onClick={() => resetScene3()}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-blue-200 cursor-pointer ml-1"
                aria-label="시상 연출 초기화"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Main Center Slot / Character Draw Stage */}
          <div className="max-w-5xl mx-auto w-full my-auto py-6 relative z-20">
            <div className="brand-royal-hero rounded-[2.5rem] p-7 sm:p-12 text-center relative overflow-hidden min-h-[320px] flex flex-col items-center justify-center">
              {drawPhase === 'IDLE' && (
                <div className="space-y-4 max-w-lg mx-auto relative z-20">
                  <span className="inline-block px-4 py-1 rounded-full brand-gold-badge text-xs font-black">
                    READY TO ANNOUNCE
                  </span>
                  <h2 className="text-2xl sm:text-4xl font-black text-white leading-tight">
                    총 <span className="text-[#fde9a7]">{rankedEntries.length}개</span>의 예상 표어 중
                    <br />
                    최고 득점 주인공을 뽑아볼까요?
                  </h2>
                  <p className="text-xs sm:text-sm text-blue-200">
                    아래에서 발표할 등수 버튼을 누르면 수많은 표어들이 회전한 뒤 수상자가 공개됩니다!
                  </p>
                </div>
              )}

              {drawPhase === 'ROLLING' && rankedEntries[rollingMottoIdx] && (
                <div className="space-y-4 max-w-2xl mx-auto relative z-20">
                  <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400 text-slate-950 font-black text-sm animate-bounce">
                    🥁 두구두구... {topWinners[currentTargetIdx]?.rank}위 주인공 검색 중!!
                  </span>
                  <div className="bg-[#011230]/85 border-2 border-[#fde9a7] rounded-3xl px-8 py-7 shadow-2xl">
                    <p className="font-jua text-2xl sm:text-4xl text-[#fde9a7] tracking-wide">
                      “{rankedEntries[rollingMottoIdx].mottoText}”
                    </p>
                    <p className="text-sm text-blue-200 mt-2 font-bold">
                      {rankedEntries[rollingMottoIdx].department} · ???
                    </p>
                  </div>
                </div>
              )}

              {drawPhase === 'REVEALED' && topWinners[currentTargetIdx] && (() => {
                const w = topWinners[currentTargetIdx];
                const medal = w.rank === 1 ? '🥇' : w.rank === 2 ? '🥈' : w.rank === 3 ? '🥉' : '🏅';
                return (
                  <div className="space-y-4 max-w-2xl mx-auto relative z-20">
                    <div className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full brand-gold-badge text-sm sm:text-base font-black shadow-lg">
                      {medal} 축하합니다! {w.isTied ? `공동 ${w.rank}위` : `영광의 ${w.rank}위`} ({w.score.total}점)
                    </div>

                    <div className="bg-white text-[#0b1933] rounded-3xl p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.5)] border-2 border-[#f2c75c] space-y-2">
                      <div className="flex items-center justify-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-[#03317b] text-[#fde9a7] text-sm font-extrabold">
                          {w.department}
                        </span>
                        <strong className="text-2xl sm:text-4xl font-black text-[#0b1933]">
                          {w.name} 성도님
                        </strong>
                      </div>
                      <p className="font-jua text-2xl sm:text-4xl text-[#03317b] pt-2">
                        “{w.mottoText}”
                      </p>
                      <p className="text-xs sm:text-sm text-slate-500 font-bold pt-1">
                        핵심어 {w.score.keywordScore} · 어순 {w.score.orderScore} · 조사 {w.score.particleScore} · 띄어쓰기 {w.score.spacingScore}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Animated Stage Mascots */}
              <img
                src={CHEONGRANGI_AWARD_SRC}
                alt=""
                aria-hidden="true"
                className={`hidden sm:block pointer-events-none absolute -bottom-4 left-4 h-44 w-auto drop-shadow-2xl z-10 ${
                  drawPhase === 'ROLLING' ? 'animate-bounce' : 'mascot-bob'
                }`}
              />
              <img
                src={CHEONGSUNI_SRC}
                alt=""
                aria-hidden="true"
                className={`hidden sm:block pointer-events-none absolute -bottom-4 right-4 h-44 w-auto drop-shadow-2xl z-10 ${
                  drawPhase === 'ROLLING' ? 'animate-bounce' : 'mascot-bob'
                }`}
              />
            </div>

            {/* Trigger Buttons for Each Winner Slot (e.g. 3위 -> 2위 -> 1위 역순 발표!) */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {[...topWinners]
                .map((w, idx) => ({ w, idx }))
                .reverse()
                .map(({ w, idx }) => {
                  const isDone = revealedIndices.includes(idx);
                  return (
                    <button
                      key={w.participantId}
                      type="button"
                      disabled={drawPhase === 'ROLLING'}
                      onClick={() => startSlotDraw(idx)}
                      className={`px-5 py-3 rounded-2xl font-extrabold text-sm transition cursor-pointer ${
                        isDone
                          ? 'bg-white/15 text-[#fde9a7] border border-[#fde9a7]/50'
                          : idx === 0
                          ? 'brand-gold-btn text-base'
                          : 'brand-royal-btn'
                      }`}
                    >
                      {isDone
                        ? `✓ ${idx + 1}번째 (${w.name})`
                        : `🎬 ${w.isTied ? `공동 ${w.rank}위` : `${w.rank}위`} 추첨 발표!`}
                    </button>
                  );
                })}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SCENE 4: ELECTION BROADCAST STYLE POPULAR / WACKY MOTTO RACE!         */}
      {/* ===================================================================== */}
      {scene === 'SCENE_4_ELECTION_RACE' && (
        <section className="flex-1 bg-gradient-to-b from-[#040d21] via-[#07193d] to-[#040d21] relative flex flex-col justify-between p-4 sm:p-7 overflow-hidden">
          {/* Broadcast Election Header */}
          <div className="max-w-6xl mx-auto w-full bg-[#0a1e47]/90 border border-[#f2c75c]/45 rounded-3xl p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 shadow-2xl">
            <div className="flex items-center gap-3.5">
              <div className="px-3.5 py-2 rounded-2xl bg-rose-600 text-white font-black text-xs sm:text-sm tracking-wider flex items-center gap-1.5 shadow-lg">
                <Tv className="w-4 h-4" />
                개표방송 LIVE
              </div>
              <div>
                <h1 className="text-lg sm:text-2xl font-black text-white">
                  성도 공감 <span className="text-gold-gradient">인기·이색 표어 특별상</span> 실시간 개표 현황
                </h1>
                <p className="text-xs text-blue-200 font-medium">
                  카드를 클릭하면 강사님 즉석 호명용 대형 스포트라이트 창이 열립니다
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Configurable Cutoff Selector */}
              <div className="flex items-center gap-1.5 bg-[#041029] px-3 py-1.5 rounded-xl border border-white/10">
                <span className="text-[11px] font-bold text-blue-200">당선권:</span>
                {[3, 5, 7].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setElectionCutoff(cnt)}
                    className={`px-2 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                      electionCutoff === cnt
                        ? 'brand-gold-badge'
                        : 'text-blue-200 hover:bg-white/10'
                    }`}
                  >
                    상위 {cnt}명
                  </button>
                ))}
              </div>

              {/* Counting Gauge */}
              <div className="bg-[#041029] px-4 py-1.5 rounded-xl border border-[#fde9a7]/35 text-right min-w-[7.5rem]">
                <span className="text-[10px] font-bold text-blue-300 block">실시간 개표율</span>
                <strong className="text-lg sm:text-xl font-black text-[#fde9a7] tabular-nums">
                  {countingPct.toFixed(1)}%
                </strong>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCountingPct(0);
                  setRaceRunning(true);
                }}
                className="px-4 py-2.5 rounded-2xl brand-gold-btn font-black text-xs sm:text-sm cursor-pointer"
              >
                🗳️ {countingPct > 0 ? '개표 레이스 다시 시작!' : '개표 레이스 시작!'}
              </button>
            </div>
          </div>

          {/* Animated Overtaking Election Bar Chart Race */}
          <div className="max-w-6xl mx-auto w-full my-auto py-4 space-y-2.5">
            {liveElectionStandings.map((cand, idx) => {
              const rank = idx + 1;
              const inWinnerZone = rank <= electionCutoff;
              const isConfirmed = countingPct >= 100 && inWinnerZone;
              const widthPct =
                countingPct === 0
                  ? 8
                  : Math.max(12, Math.min(100, (cand.currentVotes / maxElectionVotes) * 100));
              const isCloseBattle =
                countingPct > 10 &&
                countingPct < 100 &&
                idx > 0 &&
                Math.abs(liveElectionStandings[idx - 1].currentVotes - cand.currentVotes) <= 4;

              return (
                <React.Fragment key={cand.participantId}>
                  {idx === electionCutoff && (
                    <div className="flex items-center gap-3 py-1">
                      <div className="flex-1 border-t border-dashed border-rose-400/60" />
                      <span className="text-[11px] font-black text-rose-300 px-3 py-0.5 rounded-full bg-rose-950/80 border border-rose-400/40">
                        ▲ 특별상 당선권 커트라인 (상위 {electionCutoff}명) ▲
                      </span>
                      <div className="flex-1 border-t border-dashed border-rose-400/60" />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setSpotlightFunnyEntry(cand)}
                    className={`w-full text-left rounded-2xl p-3 sm:px-5 border transition-all duration-300 cursor-pointer relative overflow-hidden ${
                      isConfirmed
                        ? 'bg-[#0d275c] border-[#f2c75c] ring-2 ring-[#f2c75c]/50'
                        : inWinnerZone
                        ? 'bg-[#091e47]/90 border-blue-400/35 hover:border-[#fde9a7]'
                        : 'bg-[#06132e]/80 border-white/10 opacity-80 hover:opacity-100'
                    }`}
                  >
                    {/* Animated Election Progress Bar Background */}
                    <div
                      className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                        rank === 1
                          ? 'bg-gradient-to-r from-[#03317b] via-[#0b4eb8] to-[#d89f26]/55'
                          : inWinnerZone
                          ? 'bg-gradient-to-r from-[#03317b]/90 to-[#0847a6]/60'
                          : 'bg-white/6'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />

                    <div className="relative z-10 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl font-black text-sm flex items-center justify-center shrink-0 ${
                            rank === 1
                              ? 'brand-gold-badge'
                              : inWinnerZone
                              ? 'bg-blue-500 text-white'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {rank}
                        </span>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-extrabold text-[#fde9a7]">
                              {cand.department} · {cand.name}
                            </span>
                            {isCloseBattle && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black animate-pulse">
                                <Flame className="w-3 h-3" /> 초접전 역전중!
                              </span>
                            )}
                            {isConfirmed && (
                              <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black shadow">
                                💮 특별상 유력·당선!
                              </span>
                            )}
                          </div>
                          <p className="font-jua text-base sm:text-2xl text-white truncate mt-0.5">
                            “{cand.mottoText}”
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <strong className="text-lg sm:text-2xl font-black text-[#fde9a7] tabular-nums">
                          {countingPct === 0 ? '0' : cand.currentVotes}
                        </strong>
                        <span className="text-xs text-blue-200 block font-bold">공감지수</span>
                      </div>
                    </div>
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* Bottom TV News Breaking Ticker */}
          <div className="max-w-6xl mx-auto w-full bg-[#03112b] border border-white/15 rounded-2xl px-4 py-2.5 flex items-center gap-3 text-xs sm:text-sm">
            <span className="px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-xs shrink-0">
              현장 속보
            </span>
            <p className="text-blue-100 font-bold truncate">
              {countingPct === 0
                ? '개표 시작 버튼을 누르면 성도님들의 센스 공감 득표가 실시간으로 집계되며 순위 역전 드라마가 펼쳐집니다!'
                : countingPct < 100
                ? `실시간 집계 중 (${countingPct.toFixed(0)}%) — 현재 1위 ‘${
                    liveElectionStandings[0]?.mottoText ?? ''
                  }’ (${liveElectionStandings[0]?.department} ${liveElectionStandings[0]?.name}) 선두 질주!`
                : `개표 100% 완료! 상위 ${electionCutoff}명의 재치 만점 이색 표어 주인공이 결정되었습니다! 카드를 클릭해 크게 띄워 시상하세요.`}
            </p>
          </div>

          {/* Pastor Instant Spotlight Overlay when clicking any funny motto */}
          {spotlightFunnyEntry && (
            <div
              onClick={() => setSpotlightFunnyEntry(null)}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-6 cursor-pointer"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="max-w-3xl w-full brand-royal-hero rounded-[2.5rem] p-8 sm:p-12 text-center relative overflow-hidden space-y-5 cursor-default"
              >
                <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full brand-gold-badge text-sm font-black">
                  <Award className="w-4 h-4" /> 이색·인기 표어 특별상 스포트라이트
                </span>
                <p className="font-jua text-3xl sm:text-5xl text-white leading-snug py-2">
                  “<span className="text-gold-gradient">{spotlightFunnyEntry.mottoText}</span>”
                </p>
                <div className="text-xl sm:text-3xl font-black text-[#fde9a7]">
                  {spotlightFunnyEntry.department} · {spotlightFunnyEntry.name} 성도님
                </div>
                <button
                  type="button"
                  onClick={() => setSpotlightFunnyEntry(null)}
                  className="mt-4 px-6 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-sm font-extrabold text-white cursor-pointer"
                >
                  개표 현황판으로 돌아가기
                </button>

                <img
                  src={CHEONGRANGI_AWARD_SRC}
                  alt=""
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute -bottom-4 left-4 h-40 w-auto"
                />
                <img
                  src={CHEONGSUNI_SRC}
                  alt=""
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute -bottom-4 right-4 h-40 w-auto"
                />
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
