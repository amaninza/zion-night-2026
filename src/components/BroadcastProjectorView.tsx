import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Award,
  Film,
  Flame,
  Maximize,
  Minimize,
  PlusCircle,
  Radio,
  RotateCcw,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_PEEK_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import { STICKER_FONTS, STICKER_THEMES } from '../lib/styles';
import type { ParticipantRecord, RankedMottoEntry } from '../lib/types';

interface BroadcastProjectorViewProps {
  yearLabel: string;
  officialAnswer: string;
  participants: ParticipantRecord[];
  rankedEntries: RankedMottoEntry[];
  joinUrl: string;
  onPlayIntroVideo: () => void;
  onExit: () => void;
}

type BroadcastScene =
  | 'SCENE_1_OPENING'
  | 'SCENE_2_LANTERN_WALL'
  | 'SCENE_3_SCORE_AWARD'
  | 'SCENE_4_RANKING_RACE';

/**
 * Full-Screen HTML5 Canvas Golden Fireworks & Confetti Overlay for 1st Place Finale!
 */
const FullscreenFireworksCanvas: React.FC<{ active: boolean }> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
      alpha: number;
      decay: number;
      isConfetti?: boolean;
      rot: number;
      vRot: number;
    }

    const colors = ['#fde9a7', '#f5c451', '#ffffff', '#ff85a2', '#60a5fa', '#fbbf24'];
    const particles: Particle[] = [];

    const spawnBurst = (bx: number, by: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 3.5 + Math.random() * 9.5;
        particles.push({
          x: bx,
          y: by,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          size: 3 + Math.random() * 5,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          decay: 0.011 + Math.random() * 0.01,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.2,
        });
      }
    };

    // Initial grand multi-burst across the whole screen!
    spawnBurst(canvas.width * 0.5, canvas.height * 0.42, 95);
    spawnBurst(canvas.width * 0.22, canvas.height * 0.35, 70);
    spawnBurst(canvas.width * 0.78, canvas.height * 0.35, 70);

    let frame = 0;
    let rafId = 0;

    const loop = () => {
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (frame % 26 === 0) {
        spawnBurst(
          canvas.width * (0.15 + Math.random() * 0.7),
          canvas.height * (0.2 + Math.random() * 0.4),
          60
        );
      }

      // Falling golden confetti ribbons
      if (frame % 3 === 0 && particles.length < 420) {
        particles.push({
          x: Math.random() * canvas.width,
          y: -15,
          vx: (Math.random() - 0.5) * 2.2,
          vy: 2.5 + Math.random() * 3.5,
          size: 7 + Math.random() * 6,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 0.95,
          decay: 0.003,
          isConfetti: true,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.16,
        });
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (!p.isConfetti) {
          p.vy += 0.14;
          p.vx *= 0.985;
        }
        p.rot += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > canvas.height + 30) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.isConfetti) {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-50"
    />
  );
};

export const BroadcastProjectorView: React.FC<BroadcastProjectorViewProps> = ({
  yearLabel,
  officialAnswer,
  participants,
  rankedEntries,
  joinUrl,
  onPlayIntroVideo,
  onExit,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<BroadcastScene>('SCENE_1_OPENING');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    QRCode.toDataURL(joinUrl || window.location.href, {
      width: 380,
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

  // ===========================================================================
  // SCENE 2: Arrival Queue (5.0s sequential spotlight) <-> Full Panorama View!
  // ===========================================================================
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

  const [arrivalQueue, setArrivalQueue] = useState<ParticipantRecord[]>([]);
  const [activeArrival, setActiveArrival] = useState<ParticipantRecord | null>(null);
  const [arrivalProgressMs, setArrivalProgressMs] = useState(0); // 0 -> 5000ms
  const prevMsgCountRef = useRef<number>(visibleMessages.length);
  const simCursorRef = useRef<number>(0);

  // Automatically enqueue newly submitted messages in real time!
  useEffect(() => {
    if (visibleMessages.length > prevMsgCountRef.current) {
      const addedCount = visibleMessages.length - prevMsgCountRef.current;
      const newlyAdded = visibleMessages.slice(0, addedCount);
      setArrivalQueue((q) => [...q, ...newlyAdded]);
    }
    prevMsgCountRef.current = visibleMessages.length;
  }, [visibleMessages]);

  // Pop next arrived message when idle
  useEffect(() => {
    if (!activeArrival && arrivalQueue.length > 0) {
      const [next, ...rest] = arrivalQueue;
      setActiveArrival(next);
      setArrivalQueue(rest);
      setArrivalProgressMs(0);
    }
  }, [activeArrival, arrivalQueue]);

  // Run exact 5.0-second timer for activeArrival, then return to Full Panorama if queue is empty!
  useEffect(() => {
    if (!activeArrival) return;
    const DURATION = 5000;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= DURATION) {
        setArrivalProgressMs(DURATION);
        setActiveArrival(null);
        return;
      }
      setArrivalProgressMs(elapsed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeArrival]);

  const simulateIncomingLanterns = (count: number) => {
    if (visibleMessages.length === 0) return;
    const batch: ParticipantRecord[] = [];
    for (let i = 0; i < count; i++) {
      const item = visibleMessages[(simCursorRef.current + i) % visibleMessages.length];
      batch.push(item);
    }
    simCursorRef.current = (simCursorRef.current + count) % visibleMessages.length;
    setArrivalQueue((q) => [...q, ...batch]);
  };

  // ===========================================================================
  // SCENE 3: High-Score Motto Slot Draw + Full-Screen 1st Place Explosion!
  // ===========================================================================
  const [awardCutoffCount, setAwardCutoffCount] = useState<number>(3);
  const [drawPhase, setDrawPhase] = useState<
    'IDLE' | 'ROLLING' | 'CHAMPION_EXPLOSION' | 'REVEALED'
  >('IDLE');
  const [rollingMottoIdx, setRollingMottoIdx] = useState(0);
  const [currentTargetIdx, setCurrentTargetIdx] = useState<number>(2);
  const [revealedIndices, setRevealedIndices] = useState<number[]>([]);

  const topWinners = useMemo(
    () => rankedEntries.slice(0, Math.min(awardCutoffCount, rankedEntries.length)),
    [rankedEntries, awardCutoffCount]
  );

  const startSlotDraw = (winnerIndex: number) => {
    const target = topWinners[winnerIndex];
    if (!target) return;
    setCurrentTargetIdx(winnerIndex);
    setDrawPhase('ROLLING');

    let ticks = 0;
    const interval = window.setInterval(() => {
      ticks++;
      setRollingMottoIdx((prev) => (prev + 1) % Math.max(1, rankedEntries.length));
      if (ticks >= 26) {
        window.clearInterval(interval);
        // For 1st Place (rank === 1): erupt into a 2.5s FULL-SCREEN GOLDEN SUPERNOVA first!
        if (target.rank === 1) {
          setDrawPhase('CHAMPION_EXPLOSION');
          window.setTimeout(() => {
            setDrawPhase('REVEALED');
            setRevealedIndices((prev) =>
              prev.includes(winnerIndex) ? prev : [...prev, winnerIndex]
            );
          }, 2500);
        } else {
          setDrawPhase('REVEALED');
          setRevealedIndices((prev) =>
            prev.includes(winnerIndex) ? prev : [...prev, winnerIndex]
          );
        }
      }
    }, 85);
  };

  const resetScene3 = (newCutoff?: number) => {
    const cut = newCutoff ?? awardCutoffCount;
    setDrawPhase('IDLE');
    setRevealedIndices([]);
    setCurrentTargetIdx(Math.max(0, Math.min(cut, rankedEntries.length) - 1));
  };

  // ===========================================================================
  // SCENE 4: Live Ranking Race (공감·화제의 표어 실시간 차트 레이스 — 대외비 특별코너)
  // ===========================================================================
  const [raceCutoff, setRaceCutoff] = useState<number>(5);
  const [countingPct, setCountingPct] = useState<number>(0);
  const [raceRunning, setRaceRunning] = useState(false);
  const [spotlightEntry, setSpotlightEntry] = useState<RankedMottoEntry | null>(null);

  const raceCandidates = useMemo(() => {
    return [...rankedEntries]
      .sort((a, b) => {
        const scoreA = (a.pastorStarred ? 18 : 0) + a.likes * 2;
        const scoreB = (b.pastorStarred ? 18 : 0) + b.likes * 2;
        return scoreB - scoreA;
      })
      .slice(0, 8);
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

  const liveRaceStandings = useMemo(() => {
    const progress = countingPct / 100;
    const computed = raceCandidates.map((cand, baseIdx) => {
      const finalPoints = Math.max(12, cand.likes * 3 + (cand.pastorStarred ? 15 : 0));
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
      const currentPoints = Math.round(finalPoints * surgeWave);
      return {
        ...cand,
        finalPoints,
        currentPoints,
        baseIdx,
      };
    });

    computed.sort((a, b) => b.currentPoints - a.currentPoints || a.baseIdx - b.baseIdx);
    return computed;
  }, [raceCandidates, countingPct]);

  const maxRacePoints = Math.max(
    1,
    ...liveRaceStandings.map((c) => Math.max(c.currentPoints, c.finalPoints))
  );

  const isFirstPlaceFireworksActive =
    (scene === 'SCENE_3_SCORE_AWARD' &&
      (drawPhase === 'CHAMPION_EXPLOSION' ||
        (drawPhase === 'REVEALED' && topWinners[currentTargetIdx]?.rank === 1))) ||
    (scene === 'SCENE_4_RANKING_RACE' && countingPct >= 100);

  return (
    <div
      ref={stageRef}
      className="min-h-[calc(100dvh-3rem)] bg-[#010e26] text-white flex flex-col justify-between relative overflow-hidden select-none"
    >
      {/* Fullscreen Fireworks Canvas whenever 1st Place explodes or Race completes! */}
      <FullscreenFireworksCanvas active={isFirstPlaceFireworksActive} />

      {/* Top Broadcast Switcher Bar */}
      <header className="relative z-40 bg-[#010b1f]/92 backdrop-blur-md border-b border-white/10 px-4 py-2.5">
        <div className="max-w-[96vw] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-black tracking-wider">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              PROJECTOR SCREEN
            </span>
            <button
              type="button"
              onClick={onPlayIntroVideo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/22 text-xs font-extrabold text-[#fde9a7] border border-[#fde9a7]/35 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              10초 오프닝 영상 재생
            </button>
          </div>

          <nav aria-label="프로젝터 연출 장면 전환" className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'SCENE_1_OPENING', label: '1. 오프닝 배경·QR' },
                { id: 'SCENE_2_LANTERN_WALL', label: '2. 한마디 등불월 (5초 도착큐)' },
                { id: 'SCENE_3_SCORE_AWARD', label: '3. 본상 추첨·1위 폭발 시상식' },
                { id: 'SCENE_4_RANKING_RACE', label: '4. 화제·이색표어 실시간 레이스 (대외비)' },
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
              {isFullscreen ? '전체화면 해제' : '전체화면'}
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
      {/* SCENE 1: OPENING AMBIENT WALLPAPER + GIANT QR & COUNTER               */}
      {/* ===================================================================== */}
      {scene === 'SCENE_1_OPENING' && (
        <section className="flex-1 zion-night-canvas relative flex items-center justify-center p-6 sm:p-14 overflow-hidden">
          <div className="max-w-[90vw] 2xl:max-w-[1540px] w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative z-20">
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <span className="inline-flex items-center gap-2 px-5 py-2 rounded-full brand-gold-badge text-sm sm:text-base font-black tracking-wide">
                <Sparkles className="w-4 h-4" />
                2026 YEAR-END ZION NIGHT · 거제교회
              </span>

              <h1 className="text-5xl sm:text-7xl xl:text-8xl font-black tracking-tight leading-[1.1]">
                별빛으로 수놓는
                <br />
                <span className="text-gold-gradient">신 43년 시온의 밤</span>
              </h1>

              <p className="text-lg sm:text-2xl text-blue-100/90 leading-relaxed font-medium max-w-2xl mx-auto lg:mx-0">
                스마트폰으로 화면의 QR코드를 스캔해
                <br />
                <strong>올해의 감사 한마디 등불</strong>과 <strong>{yearLabel} 예상 표어</strong>를 남겨주세요!
              </p>

              <div className="inline-flex items-center gap-6 bg-[#011538]/75 backdrop-blur-md border border-[#fde9a7]/35 rounded-3xl px-8 py-5">
                <div>
                  <span className="text-xs sm:text-sm font-bold text-blue-200 block">실시간 참여 성도</span>
                  <strong className="text-3xl sm:text-4xl font-black text-[#fde9a7]">
                    {participants.length}명 참여 중
                  </strong>
                </div>
                <div className="w-px h-12 bg-white/15" />
                <div>
                  <span className="text-xs sm:text-sm font-bold text-blue-200 block">입력 마감 시각</span>
                  <strong className="text-2xl sm:text-3xl font-black text-white">23:55 마감</strong>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center">
              <div className="bg-white/95 text-[#0b1933] rounded-[2.5rem] p-8 sm:p-10 shadow-[0_28px_70px_rgba(0,0,0,0.6)] border-2 border-[#f2c75c] text-center space-y-4 max-w-md w-full">
                <span className="inline-block px-4 py-1.5 rounded-full bg-[#eef3fb] text-[#03317b] font-extrabold text-sm">
                  📱 카메라로 스캔하여 바로 입장
                </span>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="현장 참여 QR코드"
                    className="w-60 sm:w-72 h-auto mx-auto rounded-2xl"
                  />
                )}
                <p className="font-extrabold text-base sm:text-lg text-[#03317b]">
                  1인 1회 확정 · 송구영신예배 현장 시상
                </p>
              </div>
            </div>
          </div>

          <img
            src={CHEONGRANGI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden xl:block pointer-events-none absolute -bottom-6 left-6 h-80 w-auto opacity-95 drop-shadow-2xl z-10 mascot-bob"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden xl:block pointer-events-none absolute -bottom-6 right-6 h-80 w-auto opacity-95 drop-shadow-2xl z-10 mascot-bob"
            style={{ animationDelay: '1.1s' }}
          />
        </section>
      )}

      {/* ===================================================================== */}
      {/* SCENE 2: 5-SEC SEQUENTIAL ARRIVAL QUEUE <-> FULL ALL-LANTERNS VIEW    */}
      {/* ===================================================================== */}
      {scene === 'SCENE_2_LANTERN_WALL' && (
        <section className="flex-1 zion-night-canvas relative flex flex-col justify-between p-5 sm:p-8 overflow-hidden">
          {/* Top Bar */}
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 max-w-[94vw] mx-auto w-full">
            <div className="flex items-center gap-4">
              <div>
                <span className="text-xs font-extrabold tracking-widest text-[#fde9a7] uppercase block">
                  {activeArrival
                    ? `🏮 새 등불 도착 클로즈업 중 (대기열 ${arrivalQueue.length}건 남음)`
                    : `✨ 전체 등불 파노라마 모드 (총 ${visibleMessages.length}건 게시 중)`}
                </span>
                <h1 className="font-jua text-2xl sm:text-4xl text-white">
                  거제교회 한 해를 돌아보며 <span className="text-gold-gradient">한마디!</span>
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => simulateIncomingLanterns(1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl brand-gold-btn text-xs font-extrabold cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />새 등불 1건 도착 시연 (5초)
              </button>
              <button
                type="button"
                onClick={() => simulateIncomingLanterns(3)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/14 hover:bg-white/22 border border-[#fde9a7]/45 text-xs font-extrabold text-[#fde9a7] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                3건 연속 도착 시연 (5초×3 순차 후 전체화면 복귀)
              </button>
            </div>
          </div>

          {/* MAIN BODY: Full All-Lanterns Panorama View (Dims softly ONLY while a newly arrived message is playing its 5s spotlight!) */}
          <div className="relative flex-1 flex items-center justify-center my-3 max-w-[95vw] mx-auto w-full">
            <div
              className={`w-full grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 transition-all duration-500 ${
                activeArrival ? 'opacity-20 scale-[0.98] blur-[2px]' : 'opacity-100 scale-100'
              }`}
            >
              {visibleMessages.slice(0, 24).map((p) => {
                const m = p.message!;
                const th = STICKER_THEMES[m.theme] || STICKER_THEMES.butter;
                const fn = STICKER_FONTS[m.font] || STICKER_FONTS.gaegu;
                return (
                  <article
                    key={p.id}
                    className={`p-3.5 rounded-2xl border-2 shadow-lg ${th.cardBg} ${th.cardBorder} min-h-[126px] flex flex-col justify-between`}
                  >
                    <p
                      className={`${fn.className} text-base sm:text-lg leading-snug ${th.textColor} text-center my-auto`}
                    >
                      {m.editedText ?? m.text}
                    </p>
                    <span className={`${fn.className} text-xs sm:text-sm ${th.subTextColor} text-right mt-2`}>
                      - {p.department} {p.name}
                    </span>
                  </article>
                );
              })}
            </div>

            {/* 5.0-SECOND SEQUENTIAL NEW ARRIVAL SPOTLIGHT OVERLAY */}
            {activeArrival && activeArrival.message && (() => {
              const m = activeArrival.message;
              const th = STICKER_THEMES[m.theme] || STICKER_THEMES.butter;
              const fn = STICKER_FONTS[m.font] || STICKER_FONTS.gaegu;
              const remainSec = Math.max(0, (5000 - arrivalProgressMs) / 1000);

              return (
                <div
                  key={`${activeArrival.id}-${arrivalQueue.length}`}
                  className="absolute inset-0 z-30 flex items-center justify-center p-4"
                >
                  <div
                    className={`relative max-w-3xl w-full rounded-[2.5rem] p-8 sm:p-12 border-4 shadow-[0_30px_90px_rgba(0,0,0,0.8),0_0_80px_rgba(253,233,167,0.45)] ${th.cardBg} ${th.cardBorder}`}
                  >
                    <div className="absolute -top-5 left-1/2 -translate-x-1/2 px-5 py-1.5 rounded-full brand-gold-badge text-sm font-black shadow-xl flex items-center gap-2 whitespace-nowrap">
                      <span>🏮 방금 도착한 따뜻한 한마디 등불!</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#03317b] text-[#fde9a7] text-xs tabular-nums">
                        {remainSec.toFixed(1)}s
                      </span>
                      {arrivalQueue.length > 0 && (
                        <span className="text-xs font-extrabold opacity-80">
                          (다음 대기 {arrivalQueue.length}건)
                        </span>
                      )}
                    </div>

                    <img
                      src={CHEONGSUNI_PEEK_SRC}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-16 right-10 h-24 w-auto drop-shadow-xl"
                    />

                    <div className={`rounded-3xl border-2 ${th.innerBorder} p-8 sm:p-12 space-y-6`}>
                      <p
                        className={`${fn.className} text-3xl sm:text-5xl leading-snug ${th.textColor} text-center`}
                      >
                        “{m.editedText ?? m.text}”
                      </p>
                      <p
                        className={`${fn.className} text-xl sm:text-3xl ${th.subTextColor} text-right`}
                      >
                        - {activeArrival.department} {activeArrival.name}
                      </p>
                    </div>

                    {/* 5-Second Countdown Bar */}
                    <div className="mt-5 h-2 w-full rounded-full bg-black/10 overflow-hidden">
                      <div
                        className="h-full bg-[#03317b] transition-none"
                        style={{ width: `${Math.max(0, 100 - (arrivalProgressMs / 5000) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SCENE 3: GIANT ARENA SCORE AWARD + FULLSCREEN 1ST PLACE EXPLOSION!    */}
      {/* ===================================================================== */}
      {scene === 'SCENE_3_SCORE_AWARD' && (
        <section className="flex-1 zion-night-canvas relative flex flex-col justify-between p-6 sm:p-10 overflow-hidden">
          {/* Top Award Control Header */}
          <div className="max-w-[92vw] 2xl:max-w-[1560px] mx-auto w-full flex flex-wrap items-center justify-between gap-3 relative z-20">
            <div>
              <span className="text-xs sm:text-sm font-extrabold text-[#fde9a7] tracking-wider uppercase">
                OFFICIAL MOTTO AWARD · {yearLabel} 공식 표어: “{officialAnswer}”
              </span>
              <h1 className="text-3xl sm:text-5xl font-black text-white mt-0.5">
                {yearLabel} 표어를 맞춰라! <span className="text-gold-gradient">영광의 수상자 발표</span>
              </h1>
            </div>

            <div className="flex items-center gap-2 bg-[#011538]/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/15">
              <span className="text-xs font-bold text-blue-200">시상 인원:</span>
              {[1, 3, 5, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setAwardCutoffCount(n);
                    resetScene3(n);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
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
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* FULL-SCREEN 1ST PLACE GOLDEN SUPERNOVA EXPLOSION TAKEOVER! */}
          {drawPhase === 'CHAMPION_EXPLOSION' && (
            <div className="fixed inset-0 z-40 bg-[#01112e]/95 flex flex-col items-center justify-center text-center p-8 overflow-hidden">
              {/* Rotating Giant Golden Sunburst Rays */}
              <div
                aria-hidden="true"
                className="absolute w-[180vmax] h-[180vmax] opacity-30 animate-[spin_14s_linear_infinite]"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(253,233,167,0.45) 0deg 10deg, transparent 10deg 24deg)',
                }}
              />
              <div className="relative z-20 space-y-6 animate-bounce">
                <span className="inline-block px-7 py-2.5 rounded-full brand-gold-badge text-xl sm:text-3xl font-black tracking-widest shadow-2xl">
                  👑 GRAND CHAMPION · 영광의 1위 탄생!! 👑
                </span>
                <h2 className="text-6xl sm:text-9xl font-black text-gold-gradient drop-shadow-[0_10px_40px_rgba(253,233,167,0.65)]">
                  100점 만점 주인공!
                </h2>
              </div>
              <div className="relative z-20 flex items-center justify-center gap-12 mt-6">
                <img src={CHEONGRANGI_AWARD_SRC} alt="" className="h-56 sm:h-72 w-auto drop-shadow-2xl" />
                <img src={CHEONGSUNI_SRC} alt="" className="h-56 sm:h-72 w-auto drop-shadow-2xl" />
              </div>
            </div>
          )}

          {/* Giant Arena Stage Card for PC / Projector */}
          <div className="max-w-[90vw] 2xl:max-w-[1480px] mx-auto w-full my-auto py-4 relative z-20">
            <div className="brand-royal-hero rounded-[3rem] p-8 sm:p-14 xl:p-16 text-center relative overflow-hidden min-h-[420px] xl:min-h-[490px] flex flex-col items-center justify-center">
              {drawPhase === 'IDLE' && (
                <div className="space-y-5 max-w-3xl mx-auto relative z-20">
                  <span className="inline-block px-5 py-1.5 rounded-full brand-gold-badge text-sm font-black">
                    READY TO ANNOUNCE
                  </span>
                  <h2 className="text-4xl sm:text-6xl xl:text-7xl font-black text-white leading-tight">
                    총 <span className="text-[#fde9a7]">{rankedEntries.length}개</span>의 예상 표어 중
                    <br />
                    최고 득점 주인공을 발표합니다!
                  </h2>
                  <p className="text-base sm:text-xl text-blue-200 font-medium">
                    아래 등수 발표 버튼을 누르면 표어 슬롯 회전 후 영광의 주인공이 대형 화면에 공개됩니다.
                  </p>
                </div>
              )}

              {drawPhase === 'ROLLING' && rankedEntries[rollingMottoIdx] && (
                <div className="space-y-6 max-w-4xl w-full mx-auto relative z-20">
                  <span className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-amber-400 text-slate-950 font-black text-base sm:text-xl animate-bounce">
                    🥁 두구두구... {topWinners[currentTargetIdx]?.rank}위 주인공 검색 중!!
                  </span>
                  <div className="bg-[#011230]/90 border-3 border-[#fde9a7] rounded-[2.25rem] px-10 py-12 shadow-2xl">
                    <p className="font-jua text-4xl sm:text-6xl xl:text-7xl text-[#fde9a7] tracking-wide">
                      “{rankedEntries[rollingMottoIdx].mottoText}”
                    </p>
                    <p className="text-lg sm:text-2xl text-blue-200 mt-4 font-bold">
                      {rankedEntries[rollingMottoIdx].department} · ???
                    </p>
                  </div>
                </div>
              )}

              {drawPhase === 'REVEALED' && topWinners[currentTargetIdx] && (() => {
                const w = topWinners[currentTargetIdx];
                const isFirst = w.rank === 1;
                const medal = isFirst ? '🥇' : w.rank === 2 ? '🥈' : w.rank === 3 ? '🥉' : '🏅';
                return (
                  <div className="space-y-6 max-w-4xl w-full mx-auto relative z-20">
                    <div
                      className={`inline-flex items-center gap-2 px-7 py-2.5 rounded-full brand-gold-badge font-black shadow-2xl ${
                        isFirst ? 'text-lg sm:text-2xl scale-105' : 'text-base sm:text-xl'
                      }`}
                    >
                      {medal} 축하합니다! {w.isTied ? `공동 ${w.rank}위` : `영광의 ${w.rank}위`} ·{' '}
                      {w.score.total}점
                    </div>

                    <div
                      className={`bg-white text-[#0b1933] rounded-[2.5rem] p-8 sm:p-12 xl:p-14 shadow-[0_28px_80px_rgba(0,0,0,0.65)] border-4 ${
                        isFirst ? 'border-[#f2c75c] ring-8 ring-[#fde9a7]/35' : 'border-[#e5b446]'
                      } space-y-4`}
                    >
                      <div className="flex items-center justify-center gap-3 flex-wrap">
                        <span className="px-5 py-1.5 rounded-full bg-[#03317b] text-[#fde9a7] text-lg sm:text-2xl font-extrabold">
                          {w.department}
                        </span>
                        <strong className="text-4xl sm:text-6xl xl:text-7xl font-black text-[#0b1933]">
                          {w.name} 성도님
                        </strong>
                      </div>
                      <p className="font-jua text-3xl sm:text-5xl xl:text-6xl text-[#03317b] pt-2">
                        “{w.mottoText}”
                      </p>
                      <p className="text-sm sm:text-lg text-slate-500 font-extrabold pt-2">
                        핵심어 {w.score.keywordScore}/45 · 어순 {w.score.orderScore}/25 · 조사{' '}
                        {w.score.particleScore}/15 · 띄어쓰기 {w.score.spacingScore}/15
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Giant Flanking 2D Mascots */}
              <img
                src={CHEONGRANGI_AWARD_SRC}
                alt=""
                aria-hidden="true"
                className={`hidden lg:block pointer-events-none absolute -bottom-5 left-5 h-60 xl:h-72 w-auto drop-shadow-2xl z-10 ${
                  drawPhase === 'ROLLING' ? 'animate-bounce' : 'mascot-bob'
                }`}
              />
              <img
                src={CHEONGSUNI_SRC}
                alt=""
                aria-hidden="true"
                className={`hidden lg:block pointer-events-none absolute -bottom-5 right-5 h-60 xl:h-72 w-auto drop-shadow-2xl z-10 ${
                  drawPhase === 'ROLLING' ? 'animate-bounce' : 'mascot-bob'
                }`}
              />
            </div>

            {/* Bottom Winner Trigger Bar */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {[...topWinners]
                .map((w, idx) => ({ w, idx }))
                .reverse()
                .map(({ w, idx }) => {
                  const isDone = revealedIndices.includes(idx);
                  return (
                    <button
                      key={w.participantId}
                      type="button"
                      disabled={drawPhase === 'ROLLING' || drawPhase === 'CHAMPION_EXPLOSION'}
                      onClick={() => startSlotDraw(idx)}
                      className={`px-6 py-3.5 rounded-2xl font-extrabold text-sm sm:text-base transition cursor-pointer ${
                        isDone
                          ? 'bg-white/15 text-[#fde9a7] border border-[#fde9a7]/50'
                          : w.rank === 1
                          ? 'brand-gold-btn text-base sm:text-lg px-8'
                          : 'brand-royal-btn'
                      }`}
                    >
                      {isDone
                        ? `✓ ${w.rank}위 (${w.name})`
                        : `🎬 ${w.isTied ? `공동 ${w.rank}위` : `${w.rank}위`} 추첨 발표!`}
                    </button>
                  );
                })}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SCENE 4: LIVE CHART RANKING RACE (화제·이색 표어 실시간 랭킹 레이스)    */}
      {/* ===================================================================== */}
      {scene === 'SCENE_4_RANKING_RACE' && (
        <section className="flex-1 bg-gradient-to-b from-[#040d21] via-[#07193d] to-[#040d21] relative flex flex-col justify-between p-5 sm:p-8 overflow-hidden">
          {/* Chart Show Live Header (Zero "개표/투표" terminology!) */}
          <div className="max-w-[92vw] 2xl:max-w-[1560px] mx-auto w-full bg-[#0a1e47]/90 border border-[#f2c75c]/45 rounded-3xl p-5 sm:px-7 flex flex-wrap items-center justify-between gap-4 shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="px-4 py-2 rounded-2xl bg-rose-600 text-white font-black text-xs sm:text-sm tracking-wider flex items-center gap-1.5 shadow-lg">
                <Tv className="w-4 h-4" />
                RANKING SHOW LIVE
              </div>
              <div>
                <h1 className="text-xl sm:text-3xl font-black text-white">
                  시온의 밤 깜짝 코너 · <span className="text-gold-gradient">화제 & 센스 표어 실시간 랭킹 레이스</span>
                </h1>
                <p className="text-xs sm:text-sm text-blue-200 font-medium">
                  [사전 비공개 깜짝 시상] 카드를 클릭하면 단상 호명용 대형 스포트라이트가 켜집니다
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 bg-[#041029] px-3.5 py-2 rounded-xl border border-white/10">
                <span className="text-xs font-bold text-blue-200">수상권 인원:</span>
                {[3, 5, 7].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setRaceCutoff(cnt)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                      raceCutoff === cnt
                        ? 'brand-gold-badge'
                        : 'text-blue-200 hover:bg-white/10'
                    }`}
                  >
                    TOP {cnt}
                  </button>
                ))}
              </div>

              <div className="bg-[#041029] px-4 py-1.5 rounded-xl border border-[#fde9a7]/35 text-right min-w-[8rem]">
                <span className="text-[10px] font-bold text-blue-300 block">실시간 집계 진행률</span>
                <strong className="text-xl sm:text-2xl font-black text-[#fde9a7] tabular-nums">
                  {countingPct.toFixed(1)}%
                </strong>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCountingPct(0);
                  setRaceRunning(true);
                }}
                className="px-5 py-3 rounded-2xl brand-gold-btn font-black text-sm cursor-pointer"
              >
                🔥 {countingPct > 0 ? '랭킹 레이스 다시 시작!' : '실시간 랭킹 레이스 시작!'}
              </button>
            </div>
          </div>

          {/* Animated Overtaking Ranking Bar Chart */}
          <div className="max-w-[92vw] 2xl:max-w-[1560px] mx-auto w-full my-auto py-4 space-y-2.5">
            {liveRaceStandings.map((cand, idx) => {
              const rank = idx + 1;
              const inWinnerZone = rank <= raceCutoff;
              const isConfirmed = countingPct >= 100 && inWinnerZone;
              const widthPct =
                countingPct === 0
                  ? 8
                  : Math.max(12, Math.min(100, (cand.currentPoints / maxRacePoints) * 100));
              const isCloseBattle =
                countingPct > 10 &&
                countingPct < 100 &&
                idx > 0 &&
                Math.abs(liveRaceStandings[idx - 1].currentPoints - cand.currentPoints) <= 4;

              return (
                <React.Fragment key={cand.participantId}>
                  {idx === raceCutoff && (
                    <div className="flex items-center gap-3 py-1">
                      <div className="flex-1 border-t border-dashed border-amber-400/60" />
                      <span className="text-xs font-black text-[#fde9a7] px-4 py-0.5 rounded-full bg-[#091e47] border border-[#fde9a7]/40">
                        ▲ 특별 시상권 커트라인 (TOP {raceCutoff}) ▲
                      </span>
                      <div className="flex-1 border-t border-dashed border-amber-400/60" />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setSpotlightEntry(cand)}
                    className={`w-full text-left rounded-2xl p-3.5 sm:px-6 border transition-all duration-300 cursor-pointer relative overflow-hidden ${
                      isConfirmed
                        ? 'bg-[#0d275c] border-[#f2c75c] ring-2 ring-[#f2c75c]/50'
                        : inWinnerZone
                        ? 'bg-[#091e47]/90 border-blue-400/35 hover:border-[#fde9a7]'
                        : 'bg-[#06132e]/80 border-white/10 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div
                      className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                        rank === 1
                          ? 'bg-gradient-to-r from-[#03317b] via-[#0b4eb8] to-[#d89f26]/65'
                          : inWinnerZone
                          ? 'bg-gradient-to-r from-[#03317b]/90 to-[#0847a6]/60'
                          : 'bg-white/6'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />

                    <div className="relative z-10 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-xl font-black text-base flex items-center justify-center shrink-0 ${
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
                            <span className="text-xs sm:text-sm font-extrabold text-[#fde9a7]">
                              {cand.department} · {cand.name}
                            </span>
                            {isCloseBattle && (
                              <span className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black animate-pulse">
                                <Flame className="w-3.5 h-3.5" /> 순위 대역전 접전중!
                              </span>
                            )}
                            {isConfirmed && (
                              <span className="px-3 py-0.5 rounded-full brand-gold-badge text-[11px] font-black">
                                🏆 베스트 화제표어 선정!
                              </span>
                            )}
                          </div>
                          <p className="font-jua text-lg sm:text-3xl text-white truncate mt-0.5">
                            “{cand.mottoText}”
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <strong className="text-xl sm:text-3xl font-black text-[#fde9a7] tabular-nums">
                          {countingPct === 0 ? '0' : cand.currentPoints}
                        </strong>
                        <span className="text-xs text-blue-200 block font-bold">화제지수</span>
                      </div>
                    </div>
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* Bottom Chart Show Ticker */}
          <div className="max-w-[92vw] 2xl:max-w-[1560px] mx-auto w-full bg-[#03112b] border border-white/15 rounded-2xl px-5 py-3 flex items-center gap-3 text-xs sm:text-base">
            <span className="px-3 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-xs shrink-0">
              실시간 중계
            </span>
            <p className="text-blue-100 font-bold truncate">
              {countingPct === 0
                ? '레이스 시작 버튼을 누르면 예상치 못한 화제의 표어들이 엎치락뒤치락 역전을 거듭하며 최종 베스트 순위가 공개됩니다!'
                : countingPct < 100
                ? `집계 진행 중 (${countingPct.toFixed(0)}%) — 현재 선두 ‘${
                    liveRaceStandings[0]?.mottoText ?? ''
                  }’ (${liveRaceStandings[0]?.department} ${liveRaceStandings[0]?.name}) 질주 중!`
                : `집계 100% 완료! 영광의 1위 ‘${
                    liveRaceStandings[0]?.mottoText ?? ''
                  }’ 외 상위 ${raceCutoff}건 확정! 항목을 클릭하면 크게 확대됩니다.`}
            </p>
          </div>

          {/* Giant Stage Spotlight Overlay */}
          {spotlightEntry && (
            <div
              onClick={() => setSpotlightEntry(null)}
              className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-6 cursor-pointer"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="max-w-5xl w-full brand-royal-hero rounded-[3rem] p-10 sm:p-16 text-center relative overflow-hidden space-y-6 cursor-default"
              >
                <span className="inline-flex items-center gap-2 px-5 py-2 rounded-full brand-gold-badge text-base font-black">
                  <Award className="w-5 h-5" /> 화제 · 센스 표어 깜짝 특별상
                </span>
                <p className="font-jua text-4xl sm:text-6xl xl:text-7xl text-white leading-snug py-3">
                  “<span className="text-gold-gradient">{spotlightEntry.mottoText}</span>”
                </p>
                <div className="text-2xl sm:text-4xl font-black text-[#fde9a7]">
                  {spotlightEntry.department} · {spotlightEntry.name} 성도님
                </div>
                <button
                  type="button"
                  onClick={() => setSpotlightEntry(null)}
                  className="mt-4 px-7 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-base font-extrabold text-white cursor-pointer"
                >
                  랭킹 보드로 돌아가기
                </button>

                <img
                  src={CHEONGRANGI_AWARD_SRC}
                  alt=""
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute -bottom-4 left-4 h-48 w-auto"
                />
                <img
                  src={CHEONGSUNI_SRC}
                  alt=""
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute -bottom-4 right-4 h-48 w-auto"
                />
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
