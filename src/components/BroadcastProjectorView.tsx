import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Keyboard,
  Maximize,
  Minimize,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Tv,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_PEEK_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import {
  formatAuthorSignature,
  formatKoreanText,
  getAdaptiveMottoSizeClass,
  getAdaptiveStickerSizeClass,
  STICKER_FONTS,
  STICKER_THEMES,
} from '../lib/styles';
import { broadcastSfx } from '../lib/soundEffects';
import type { EventPhase, ParticipantRecord, RankedMottoEntry } from '../lib/types';
import { useLiveClock } from '../lib/useLiveClock';
import { IntroMotionGraphic } from './IntroMotionGraphic';

interface BroadcastProjectorViewProps {
  yearLabel: string;
  officialAnswer: string;
  participants: ParticipantRecord[];
  rankedEntries: RankedMottoEntry[];
  joinUrl: string;
  isSampleMode?: boolean;
  isLiveAutoSchedule?: boolean;
  effectivePhase?: EventPhase;
  onMarkAbsent?: (participantId: string) => void;
  onClearAllAbsent?: () => void;
  onExit: () => void;
}

type CueItem =
  | { type: 'PRE_OPEN_WAITING'; label: string }
  | { type: 'OPENING_WALLPAPER'; label: string }
  | { type: 'LANTERN_WALL'; label: string }
  | { type: 'AWARD_INTRO_VIDEO'; label: string }
  | { type: 'AWARD_STANDBY'; label: string }
  | { type: 'AWARD_WINNER'; winnerIdx: number; label: string }
  | { type: 'RACE_STANDBY'; label: string }
  | { type: 'RACE_LIVE'; label: string }
  | { type: 'RACE_SPOTLIGHT'; spotIdx: number; label: string }
  | { type: 'GRAND_ENDING'; label: string };

/**
 * Full-Screen HTML5 Canvas Golden Fireworks & Confetti Overlay (Rendered inside Fullscreen stageRef!)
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
        const speed = 4 + Math.random() * 10;
        particles.push({
          x: bx,
          y: by,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          size: 3 + Math.random() * 5.5,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          decay: 0.011 + Math.random() * 0.01,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.2,
        });
      }
    };

    spawnBurst(canvas.width * 0.5, canvas.height * 0.4, 100);
    spawnBurst(canvas.width * 0.2, canvas.height * 0.35, 75);
    spawnBurst(canvas.width * 0.8, canvas.height * 0.35, 75);

    let frame = 0;
    let rafId = 0;

    const loop = () => {
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (frame % 26 === 0) {
        spawnBurst(
          canvas.width * (0.15 + Math.random() * 0.7),
          canvas.height * (0.18 + Math.random() * 0.42),
          65
        );
      }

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
      className="absolute inset-0 pointer-events-none z-40"
    />
  );
};

export const BroadcastProjectorView: React.FC<BroadcastProjectorViewProps> = ({
  yearLabel,
  officialAnswer,
  participants,
  rankedEntries,
  joinUrl,
  isSampleMode = false,
  isLiveAutoSchedule = false,
  effectivePhase = 'ANNOUNCED',
  onMarkAbsent,
  onClearAllAbsent,
  onExit,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);
  const isFullscreen = nativeFullscreen || pseudoFullscreen;
  const [fsHintVisible, setFsHintVisible] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const [topEdgeHud, setTopEdgeHud] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const touchSwipeRef = useRef<{ x: number; y: number; t: number } | null>(null);

  // Award configuration (editable when HUD is open; defaults: 본상 TOP 3, 화제상 TOP 5)
  const [awardCutoffCount, setAwardCutoffCount] = useState<number>(3);
  const [raceCutoff, setRaceCutoff] = useState<number>(5);

  // ===========================================================================
  // LIVE ABSENTEE RESCUE STATE (본상 1~3위 & 화제·센스 특별상 공통 — 청랑·청순 차순위 구출!)
  // ===========================================================================
  const [preAbsentSet, setPreAbsentSet] = useState<Set<string>>(
    () => new Set(rankedEntries.filter((e) => e.absentOnStage).map((e) => e.participantId))
  );
  const [sessionAbsentIds, setSessionAbsentIds] = useState<Set<string>>(() => new Set());
  const [mainSlotOverrides, setMainSlotOverrides] = useState<Record<number, RankedMottoEntry>>({});
  const [spotSlotOverrides, setSpotSlotOverrides] = useState<Record<number, RankedMottoEntry>>({});
  const [rescuedSlotKeys, setRescuedSlotKeys] = useState<Record<string, boolean>>({});
  const [rescueTouchArmed, setRescueTouchArmed] = useState<'RESCUE' | 'RESET' | null>(null);
  const rescueArmTimerRef = useRef<number>(0);
  const [rescueAnim, setRescueAnim] = useState<{
    phase: 'IDLE' | 'EXITING' | 'PULLING' | 'POPPED';
    targetKind: 'MAIN' | 'SPOTLIGHT';
    slotIdx: number;
    outgoing: RankedMottoEntry | null;
    incoming: RankedMottoEntry | null;
    pullRound: number;
  }>({
    phase: 'IDLE',
    targetKind: 'MAIN',
    slotIdx: 0,
    outgoing: null,
    incoming: null,
    pullRound: 0,
  });
  const rescueTimersRef = useRef<number[]>([]);

  const clearRescueTimers = useCallback(() => {
    rescueTimersRef.current.forEach((id) => window.clearTimeout(id));
    rescueTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearRescueTimers();
      if (rescueArmTimerRef.current) window.clearTimeout(rescueArmTimerRef.current);
    };
  }, [clearRescueTimers]);

  const baseEligibleMainEntries = useMemo(
    () => rankedEntries.filter((e) => !preAbsentSet.has(e.participantId)),
    [rankedEntries, preAbsentSet]
  );

  const topWinners = useMemo(
    () => baseEligibleMainEntries.slice(0, Math.min(awardCutoffCount, baseEligibleMainEntries.length)),
    [baseEligibleMainEntries, awardCutoffCount]
  );

  const fullRacePool = useMemo(() => {
    const calcHype = (e: RankedMottoEntry) =>
      (e.specialAwarded ? 48 : 0) + (e.pastorStarred ? 18 : 0) + e.likes * 3;
    return [...rankedEntries]
      .filter((e) => !preAbsentSet.has(e.participantId))
      .sort((a, b) => calcHype(b) - calcHype(a));
  }, [rankedEntries, preAbsentSet]);

  const raceCandidates = useMemo(
    () => fullRacePool.slice(0, Math.max(8, raceCutoff + 2)),
    [fullRacePool, raceCutoff]
  );

  // ===========================================================================
  // SEQUENTIAL KEYBOARD CUE SHEET (← / → Hands-Free Broadcast Deck!)
  // ===========================================================================
  const liveClock = useLiveClock();

  const cueDeck: CueItem[] = useMemo(() => {
    const cues: CueItem[] = [
      { type: 'PRE_OPEN_WAITING', label: '오픈 전 대기 화면 · 현재시각' },
      { type: 'OPENING_WALLPAPER', label: '18:00 오픈 배경 · QR' },
      { type: 'LANTERN_WALL', label: '실시간 한마디 등불월' },
      { type: 'AWARD_INTRO_VIDEO', label: '🎬 시상식 10초 오프닝 영상' },
      { type: 'AWARD_STANDBY', label: '신천지 공식 표어 대공개' },
    ];

    // Add reverse-order winner draws (e.g., 3위 -> 2위 -> 1위, with explicit tie numbering if tied!)
    for (let i = topWinners.length - 1; i >= 0; i--) {
      const w = topWinners[i];
      const r = w.rank;
      const sameRankList = topWinners.filter((x) => x.rank === r);
      const tieOrder = sameRankList.findIndex((x) => x.participantId === w.participantId) + 1;
      const rankTitle =
        w.isTied && sameRankList.length > 1
          ? `공동 ${r}위 (${tieOrder}/${sameRankList.length})`
          : w.isTied
          ? `공동 ${r}위`
          : `${r}위`;
      cues.push({
        type: 'AWARD_WINNER',
        winnerIdx: i,
        label: `본상 ${rankTitle} 추첨·발표`,
      });
    }

    // Secret Special Corner: Ranking Race + Winner Spotlights
    cues.push({ type: 'RACE_STANDBY', label: '깜짝코너 · 화제표어 타이틀' });
    cues.push({ type: 'RACE_LIVE', label: '실시간 랭킹 레이스 집계' });

    const spotCount = Math.min(raceCutoff, raceCandidates.length);
    for (let s = 0; s < spotCount; s++) {
      cues.push({
        type: 'RACE_SPOTLIGHT',
        spotIdx: s,
        label: `화제표어 TOP ${s + 1} 확대`,
      });
    }

    // Grand Finale: Official Motto Ending Screen
    cues.push({ type: 'GRAND_ENDING', label: '✨ 신천지 공식 표어 엔딩' });

    return cues;
  }, [topWinners, raceCutoff, raceCandidates.length]);

  const [cueIndex, setCueIndex] = useState(0);
  const currentCue = cueDeck[Math.min(cueIndex, cueDeck.length - 1)];

  const [bgmMuted, setBgmMuted] = useState(false);
  const [bgmVolume, setBgmVolume] = useState(0.75);
  const sfxVolRef = useRef(0.75);
  sfxVolRef.current = bgmMuted ? 0 : bgmVolume;

  const goNextCue = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    setCueIndex((prev) => Math.min(cueDeck.length - 1, prev + 1));
  }, [cueDeck.length]);

  const goPrevCue = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    setCueIndex((prev) => Math.max(0, prev - 1));
  }, []);

  // Auto-advance from Cue 1 (PRE_OPEN_WAITING) -> Cue 2 (OPENING_WALLPAPER) at 18:00:00 in real AUTO mode!
  // (In Sample/Demo mode, stays on Cue 1 so operator/pastor can advance freely with ← / →)
  const autoOpenedOnceRef = useRef(false);
  useEffect(() => {
    if (!isLiveAutoSchedule) {
      autoOpenedOnceRef.current = false;
      return;
    }
    if (
      !autoOpenedOnceRef.current &&
      effectivePhase === 'OPEN' &&
      currentCue.type === 'PRE_OPEN_WAITING'
    ) {
      autoOpenedOnceRef.current = true;
      setCueIndex(1);
    }
  }, [isLiveAutoSchedule, effectivePhase, currentCue.type]);

  // QR Code generation
  useEffect(() => {
    QRCode.toDataURL(joinUrl || window.location.href, {
      width: 380,
      margin: 2,
      color: { dark: '#03317b', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [joinUrl]);

  // Fullscreen (Native + Safari webkit + iPad CSS fallback) & Auto-Hide HUD + Mouse Cursor
  useEffect(() => {
    let hintTimer = 0;
    const getFsElement = () =>
      document.fullscreenElement ||
      (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement;

    const onFsChange = () => {
      const fs = Boolean(getFsElement());
      setNativeFullscreen(fs);
      if (fs) {
        setPseudoFullscreen(false);
        setHudVisible(false);
        setCursorHidden(true);
        setFsHintVisible(true);
        window.clearTimeout(hintTimer);
        hintTimer = window.setTimeout(() => setFsHintVisible(false), 2800);
      } else {
        setHudVisible(true);
        setCursorHidden(false);
        setFsHintVisible(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      window.clearTimeout(hintTimer);
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen) {
      setTopEdgeHud(false);
      return;
    }
    let hideTimer = window.setTimeout(() => setCursorHidden(true), 1800);
    const onMove = (e: MouseEvent) => {
      setCursorHidden(false);
      if (e.clientY <= 14) {
        setTopEdgeHud(true);
      } else if (e.clientY > 86) {
        setTopEdgeHud(false);
      }
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setCursorHidden(true), 1800);
    };
    window.addEventListener('mousemove', onMove);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.clearTimeout(hideTimer);
    };
  }, [isFullscreen]);

  const toggleFullscreen = useCallback(async () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    const fsEl =
      document.fullscreenElement ||
      (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement;

    if (fsEl) {
      if (document.exitFullscreen) {
        await document.exitFullscreen().catch(() => {});
      } else {
        (document as unknown as { webkitExitFullscreen?: () => void }).webkitExitFullscreen?.();
      }
      return;
    }

    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      setHudVisible(true);
      setTopEdgeHud(false);
      return;
    }

    const el = stageRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;

    let enteredNative = false;
    if (el?.requestFullscreen) {
      await el
        .requestFullscreen()
        .then(() => {
          enteredNative = true;
        })
        .catch(() => {});
    } else if (el?.webkitRequestFullscreen) {
      try {
        await el.webkitRequestFullscreen();
        enteredNative = true;
      } catch {
        enteredNative = false;
      }
    }

    // Fallback for iPadOS/iOS modes where Fullscreen API is unavailable
    if (!enteredNative && !document.fullscreenElement) {
      setPseudoFullscreen(true);
      setHudVisible(false);
      setFsHintVisible(true);
      window.setTimeout(() => setFsHintVisible(false), 2800);
    }
  }, [pseudoFullscreen]);

  // ===========================================================================
  // CUE 3: 4.5-Second Arrival Spotlight <-> 3-Row Leftward-Flowing Lantern Stream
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

  const [streamPaused, setStreamPaused] = useState(false);
  const [arrivalQueue, setArrivalQueue] = useState<ParticipantRecord[]>([]);
  const [activeArrival, setActiveArrival] = useState<ParticipantRecord | null>(null);
  const [arrivalProgressMs, setArrivalProgressMs] = useState(0);
  const prevMsgCountRef = useRef<number>(visibleMessages.length);
  const simCursorRef = useRef<number>(0);

  // Build 3 horizontal rows of seamless leftward-flowing lantern cards
  const lanternMarqueeRows = useMemo(() => {
    const pool = visibleMessages.slice(0, 90);
    if (pool.length === 0) return [[], [], []] as ParticipantRecord[][];

    return [0, 1, 2].map((rowIdx) => {
      let row = pool.filter((_, idx) => idx % 3 === rowIdx);
      if (row.length === 0) row = [...pool];
      // Ensure at least 8 cards per half-track so wide 16:9 / 4K screens never show empty gaps
      const padded: ParticipantRecord[] = [];
      while (padded.length < Math.max(8, row.length)) {
        padded.push(...row);
      }
      return padded;
    });
  }, [visibleMessages]);

  const simulateIncomingLanterns = useCallback(
    (count: number) => {
      if (visibleMessages.length === 0) return;
      const batch: ParticipantRecord[] = [];
      for (let i = 0; i < count; i++) {
        const item = visibleMessages[(simCursorRef.current + i) % visibleMessages.length];
        batch.push(item);
      }
      simCursorRef.current = (simCursorRef.current + count) % visibleMessages.length;
      setArrivalQueue((q) => [...q, ...batch]);
    },
    [visibleMessages]
  );

  // In Sample / Demo rehearsal mode, automatically pop up 2 incoming lantern cards when entering LANTERN_WALL,
  // and immediately clear any pending arrival spotlights when leaving LANTERN_WALL!
  useEffect(() => {
    if (currentCue.type !== 'LANTERN_WALL') {
      setArrivalQueue([]);
      setActiveArrival(null);
      setArrivalProgressMs(0);
      return;
    }

    if (!isSampleMode || isLiveAutoSchedule || visibleMessages.length === 0) return;

    const demoTimer = window.setTimeout(() => {
      simulateIncomingLanterns(Math.min(2, visibleMessages.length));
    }, 950);

    return () => window.clearTimeout(demoTimer);
  }, [currentCue.type, isSampleMode, isLiveAutoSchedule, visibleMessages.length, simulateIncomingLanterns]);

  useEffect(() => {
    if (visibleMessages.length > prevMsgCountRef.current && currentCue.type === 'LANTERN_WALL') {
      const addedCount = visibleMessages.length - prevMsgCountRef.current;
      const newlyAdded = visibleMessages.slice(0, addedCount);
      setArrivalQueue((q) => [...q, ...newlyAdded]);
    }
    prevMsgCountRef.current = visibleMessages.length;
  }, [visibleMessages, currentCue.type]);

  useEffect(() => {
    if (currentCue.type !== 'LANTERN_WALL') return;
    if (!activeArrival && arrivalQueue.length > 0) {
      const [next, ...rest] = arrivalQueue;
      setActiveArrival(next);
      setArrivalQueue(rest);
      setArrivalProgressMs(0);
      broadcastSfx.playLanternArrival(sfxVolRef.current);
    }
  }, [activeArrival, arrivalQueue, currentCue.type]);

  const ARRIVAL_DURATION_MS = 4500;
  useEffect(() => {
    if (!activeArrival) return;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= ARRIVAL_DURATION_MS) {
        setArrivalProgressMs(ARRIVAL_DURATION_MS);
        setActiveArrival(null);
        return;
      }
      setArrivalProgressMs(elapsed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeArrival]);

  // ===========================================================================
  // AUTO-TRIGGER ANIMATIONS WHEN ENTERING AWARD / RACE CUES VIA KEYBOARD →
  // ===========================================================================
  const [drawPhase, setDrawPhase] = useState<'ROLLING' | 'CHAMPION_EXPLOSION' | 'REVEALED'>(
    'REVEALED'
  );
  const [rollingMottoIdx, setRollingMottoIdx] = useState(0);

  useEffect(() => {
    if (currentCue.type !== 'AWARD_WINNER') {
      broadcastSfx.stopDrumroll();
      return;
    }
    const target = topWinners[currentCue.winnerIdx];
    if (!target) return;

    setDrawPhase('ROLLING');
    broadcastSfx.startSlotDrumroll(sfxVolRef.current);
    let ticks = 0;
    let explosionTimeout = 0;

    const interval = window.setInterval(() => {
      ticks++;
      setRollingMottoIdx((prev) => (prev + 1) % Math.max(1, rankedEntries.length));
      if (ticks >= 24) {
        window.clearInterval(interval);
        if (target.rank === 1) {
          setDrawPhase('CHAMPION_EXPLOSION');
          broadcastSfx.playChampionFireworksAndCheer(sfxVolRef.current);
          explosionTimeout = window.setTimeout(() => {
            setDrawPhase('REVEALED');
          }, 2500);
        } else {
          setDrawPhase('REVEALED');
          broadcastSfx.playWinnerApplause(sfxVolRef.current);
        }
      }
    }, 85);

    return () => {
      window.clearInterval(interval);
      broadcastSfx.stopDrumroll();
      if (explosionTimeout) window.clearTimeout(explosionTimeout);
    };
  }, [currentCue, topWinners, rankedEntries.length]);

  // Auto-run 0% -> 100% Ranking Race when entering RACE_LIVE cue via keyboard →!
  const [countingPct, setCountingPct] = useState<number>(0);

  useEffect(() => {
    if (currentCue.type !== 'RACE_LIVE') {
      broadcastSfx.stopRaceRunning();
      if (currentCue.type === 'RACE_STANDBY') setCountingPct(0);
      if (currentCue.type === 'RACE_SPOTLIGHT') {
        setCountingPct(100);
        if (currentCue.spotIdx === 0) {
          broadcastSfx.playChampionFireworksAndCheer(sfxVolRef.current);
        } else {
          broadcastSfx.playWinnerApplause(sfxVolRef.current);
        }
      }
      return;
    }

    setCountingPct(0);
    broadcastSfx.startRaceRunning(sfxVolRef.current);

    const timer = window.setInterval(() => {
      setCountingPct((prev) => {
        const next = Math.min(100, Number((prev + 1.25).toFixed(2)));
        if (next >= 100) {
          window.clearInterval(timer);
          broadcastSfx.playRaceFinish(sfxVolRef.current);
        }
        return next;
      });
    }, 105);

    return () => {
      window.clearInterval(timer);
      broadcastSfx.stopRaceRunning();
    };
  }, [currentCue]);

  const liveRaceStandings = useMemo(() => {
    const progress = countingPct / 100;
    const computed = raceCandidates.map((cand, baseIdx) => {
      const finalPoints = Math.max(
        12,
        cand.likes * 3 + (cand.pastorStarred ? 18 : 0) + (cand.specialAwarded ? 48 : 0)
      );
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

  // Final sorted standings (at 100%) for Spotlight cues
  const finalRaceStandings = useMemo(() => {
    return [...raceCandidates].sort((a, b) => {
      const pa = Math.max(
        12,
        a.likes * 3 + (a.pastorStarred ? 18 : 0) + (a.specialAwarded ? 48 : 0)
      );
      const pb = Math.max(
        12,
        b.likes * 3 + (b.pastorStarred ? 18 : 0) + (b.specialAwarded ? 48 : 0)
      );
      return pb - pa;
    });
  }, [raceCandidates]);

  // Clear any mid-flight rescue animation & touch guard if operator changes cues
  useEffect(() => {
    clearRescueTimers();
    setRescueTouchArmed(null);
    setRescueAnim((prev) => (prev.phase === 'IDLE' ? prev : { ...prev, phase: 'IDLE' }));
  }, [cueIndex, clearRescueTimers]);

  // Trigger Cheongrangi & Cheongsuni Backstage Rescue on either Main Award (1~3위) or Special Spotlight!
  const triggerAbsentRescue = useCallback(() => {
    if (rescueAnim.phase === 'EXITING' || rescueAnim.phase === 'PULLING') return;
    setRescueTouchArmed(null);

    const occupiedMainIds = new Set(
      topWinners.map((w, idx) => (mainSlotOverrides[idx] ?? w).participantId)
    );
    const spotCount = Math.min(raceCutoff, finalRaceStandings.length);
    const occupiedSpotIds = new Set(
      Array.from(
        { length: spotCount },
        (_, idx) => (spotSlotOverrides[idx] ?? finalRaceStandings[idx])?.participantId
      ).filter(Boolean) as string[]
    );

    if (currentCue.type === 'AWARD_WINNER' && drawPhase === 'REVEALED') {
      const slotIdx = currentCue.winnerIdx;
      const currentWinner = mainSlotOverrides[slotIdx] ?? topWinners[slotIdx];
      if (!currentWinner) return;

      const nextAbsent = new Set(sessionAbsentIds);
      nextAbsent.add(currentWinner.participantId);

      const nextCandidate = baseEligibleMainEntries.find(
        (e) =>
          !occupiedMainIds.has(e.participantId) &&
          !nextAbsent.has(e.participantId) &&
          !e.absentOnStage
      );
      if (!nextCandidate) return;

      setSessionAbsentIds(nextAbsent);
      onMarkAbsent?.(currentWinner.participantId);
      clearRescueTimers();

      // Beat 1 (0~720ms): Absent card tilts & whooshes off-stage
      broadcastSfx.playRaceOvertake(sfxVolRef.current);
      setRescueAnim((prev) => ({
        phase: 'EXITING',
        targetKind: 'MAIN',
        slotIdx,
        outgoing: currentWinner,
        incoming: nextCandidate,
        pullRound: prev.pullRound + 1,
      }));

      // Beat 2 (720~2220ms): Cheongrangi & Cheongsuni rush in & tug the next winner card out!
      const t1 = window.setTimeout(() => {
        broadcastSfx.startSlotDrumroll(sfxVolRef.current);
        setRescueAnim((prev) => ({ ...prev, phase: 'PULLING' }));
      }, 720);

      // Beat 3 (2220ms): New winner card pops open with cheers & applause!
      const t2 = window.setTimeout(() => {
        setMainSlotOverrides((prev) => ({ ...prev, [slotIdx]: nextCandidate }));
        setRescuedSlotKeys((prev) => ({ ...prev, [`MAIN:${slotIdx}`]: true }));
        setRescueAnim((prev) => ({ ...prev, phase: 'POPPED' }));
        if (slotIdx === 0) {
          broadcastSfx.playChampionFireworksAndCheer(sfxVolRef.current);
        } else {
          broadcastSfx.playWinnerApplause(sfxVolRef.current);
        }
      }, 2220);

      rescueTimersRef.current = [t1, t2];
      return;
    }

    if (currentCue.type === 'RACE_SPOTLIGHT') {
      const slotIdx = currentCue.spotIdx;
      const currentWinner = spotSlotOverrides[slotIdx] ?? finalRaceStandings[slotIdx];
      if (!currentWinner) return;

      const nextAbsent = new Set(sessionAbsentIds);
      nextAbsent.add(currentWinner.participantId);

      // Prefer someone who hasn't already taken a Main Award or another Spotlight slot
      const nextCandidate =
        fullRacePool.find(
          (e) =>
            !occupiedSpotIds.has(e.participantId) &&
            !occupiedMainIds.has(e.participantId) &&
            !nextAbsent.has(e.participantId) &&
            !e.absentOnStage
        ) ??
        fullRacePool.find(
          (e) =>
            !occupiedSpotIds.has(e.participantId) &&
            !nextAbsent.has(e.participantId) &&
            !e.absentOnStage
        );
      if (!nextCandidate) return;

      setSessionAbsentIds(nextAbsent);
      onMarkAbsent?.(currentWinner.participantId);
      clearRescueTimers();

      broadcastSfx.playRaceOvertake(sfxVolRef.current);
      setRescueAnim((prev) => ({
        phase: 'EXITING',
        targetKind: 'SPOTLIGHT',
        slotIdx,
        outgoing: currentWinner,
        incoming: nextCandidate,
        pullRound: prev.pullRound + 1,
      }));

      const t1 = window.setTimeout(() => {
        broadcastSfx.startSlotDrumroll(sfxVolRef.current);
        setRescueAnim((prev) => ({ ...prev, phase: 'PULLING' }));
      }, 720);

      const t2 = window.setTimeout(() => {
        setSpotSlotOverrides((prev) => ({ ...prev, [slotIdx]: nextCandidate }));
        setRescuedSlotKeys((prev) => ({ ...prev, [`SPOT:${slotIdx}`]: true }));
        setRescueAnim((prev) => ({ ...prev, phase: 'POPPED' }));
        if (slotIdx === 0) {
          broadcastSfx.playChampionFireworksAndCheer(sfxVolRef.current);
        } else {
          broadcastSfx.playWinnerApplause(sfxVolRef.current);
        }
      }, 2220);

      rescueTimersRef.current = [t1, t2];
    }
  }, [
    rescueAnim.phase,
    topWinners,
    mainSlotOverrides,
    raceCutoff,
    finalRaceStandings,
    spotSlotOverrides,
    currentCue,
    drawPhase,
    sessionAbsentIds,
    baseEligibleMainEntries,
    fullRacePool,
    onMarkAbsent,
    clearRescueTimers,
  ]);

  const handleResetAllAbsent = useCallback(() => {
    clearRescueTimers();
    setRescueTouchArmed(null);
    setPreAbsentSet(new Set());
    setSessionAbsentIds(new Set());
    setMainSlotOverrides({});
    setSpotSlotOverrides({});
    setRescuedSlotKeys({});
    setRescueAnim({
      phase: 'IDLE',
      targetKind: 'MAIN',
      slotIdx: 0,
      outgoing: null,
      incoming: null,
      pullRound: 0,
    });
    onClearAllAbsent?.();
  }, [clearRescueTimers, onClearAllAbsent]);

  const handleGuardedRescueTap = useCallback(() => {
    if (rescueTouchArmed === 'RESCUE') {
      if (rescueArmTimerRef.current) window.clearTimeout(rescueArmTimerRef.current);
      setRescueTouchArmed(null);
      triggerAbsentRescue();
      return;
    }
    if (rescueArmTimerRef.current) window.clearTimeout(rescueArmTimerRef.current);
    setRescueTouchArmed('RESCUE');
    rescueArmTimerRef.current = window.setTimeout(() => {
      setRescueTouchArmed((cur) => (cur === 'RESCUE' ? null : cur));
    }, 2800);
  }, [rescueTouchArmed, triggerAbsentRescue]);

  const handleGuardedResetTap = useCallback(() => {
    if (rescueTouchArmed === 'RESET') {
      if (rescueArmTimerRef.current) window.clearTimeout(rescueArmTimerRef.current);
      setRescueTouchArmed(null);
      handleResetAllAbsent();
      return;
    }
    if (rescueArmTimerRef.current) window.clearTimeout(rescueArmTimerRef.current);
    setRescueTouchArmed('RESET');
    rescueArmTimerRef.current = window.setTimeout(() => {
      setRescueTouchArmed((cur) => (cur === 'RESET' ? null : cur));
    }, 2800);
  }, [rescueTouchArmed, handleResetAllAbsent]);

  // Real-Time PastorView <-> Fullscreen Projector Sync:
  // 1) Before reveal cues, sync preAbsentSet directly from PastorView's absentOnStage checks.
  // 2) While displaying a winner on AWARD_WINNER or RACE_SPOTLIGHT, if Pastor marks them absentOnStage,
  //    automatically fire the Cheongrangi & Cheongsuni Rescue Animation live on the projector!
  useEffect(() => {
    const externalAbsentIds = rankedEntries
      .filter((e) => e.absentOnStage)
      .map((e) => e.participantId);

    if (
      currentCue.type !== 'AWARD_WINNER' &&
      currentCue.type !== 'RACE_SPOTLIGHT' &&
      Object.keys(mainSlotOverrides).length === 0 &&
      Object.keys(spotSlotOverrides).length === 0
    ) {
      setPreAbsentSet((prev) => {
        if (prev.size === externalAbsentIds.length && externalAbsentIds.every((id) => prev.has(id))) {
          return prev;
        }
        return new Set(externalAbsentIds);
      });
      return;
    }

    if (rescueAnim.phase === 'EXITING' || rescueAnim.phase === 'PULLING') return;

    if (currentCue.type === 'AWARD_WINNER' && drawPhase === 'REVEALED') {
      const cur = mainSlotOverrides[currentCue.winnerIdx] ?? topWinners[currentCue.winnerIdx];
      if (
        cur &&
        !sessionAbsentIds.has(cur.participantId) &&
        externalAbsentIds.includes(cur.participantId)
      ) {
        triggerAbsentRescue();
      }
    } else if (currentCue.type === 'RACE_SPOTLIGHT') {
      const cur =
        spotSlotOverrides[currentCue.spotIdx] ?? finalRaceStandings[currentCue.spotIdx];
      if (
        cur &&
        !sessionAbsentIds.has(cur.participantId) &&
        externalAbsentIds.includes(cur.participantId)
      ) {
        triggerAbsentRescue();
      }
    }
  }, [
    rankedEntries,
    currentCue,
    drawPhase,
    mainSlotOverrides,
    spotSlotOverrides,
    topWinners,
    finalRaceStandings,
    sessionAbsentIds,
    rescueAnim.phase,
    triggerAbsentRescue,
  ]);

  const hasAnyAbsentHistory =
    sessionAbsentIds.size > 0 ||
    preAbsentSet.size > 0 ||
    rankedEntries.some((e) => e.absentOnStage);

  // Subtle crisp swoosh when TOP 3 lead positions swap during live race!
  const prevTopRaceRef = useRef<string>('');
  useEffect(() => {
    if (currentCue.type !== 'RACE_LIVE' || countingPct <= 8 || countingPct >= 98) {
      prevTopRaceRef.current = '';
      return;
    }
    const topKey = liveRaceStandings
      .slice(0, Math.min(3, liveRaceStandings.length))
      .map((c) => c.participantId)
      .join('|');
    if (prevTopRaceRef.current && prevTopRaceRef.current !== topKey) {
      broadcastSfx.playRaceOvertake(sfxVolRef.current);
    }
    prevTopRaceRef.current = topKey;
  }, [currentCue.type, countingPct, liveRaceStandings]);

  // ===========================================================================
  // BROADCAST 2-TRACK REAL MP3 BGM ENGINE
  //   1) Cues 1~3 (대기 · 오픈 · 등불월) + Final Cue (표어 엔딩):
  //      '함께 달려간다' (./audio/bgm_run_together.mp3, loop)
  //   2) Cue 4 (10초 오프닝) ~ All Award & Ranking Cues (시상 끝까지):
  //      '시작전 Cinematic Corporate' (./audio/bgm_award_cinematic.mp3, seamless loop!)
  // ===========================================================================
  const bgmMainRef = useRef<HTMLAudioElement | null>(null);
  const bgmAwardRef = useRef<HTMLAudioElement | null>(null);
  const bgmMainGainRef = useRef<GainNode | null>(null);
  const bgmAwardGainRef = useRef<GainNode | null>(null);
  const bgmDuckFactorRef = useRef<number>(1.0);
  const cueTypeRef = useRef<CueItem['type']>(currentCue.type);
  cueTypeRef.current = currentCue.type;
  const prevTrackKindRef = useRef<'RUN_TOGETHER' | 'AWARD_CINEMATIC' | null>(null);

  const targetTrackKind: 'RUN_TOGETHER' | 'AWARD_CINEMATIC' = useMemo(() => {
    if (
      currentCue.type === 'PRE_OPEN_WAITING' ||
      currentCue.type === 'OPENING_WALLPAPER' ||
      currentCue.type === 'LANTERN_WALL' ||
      currentCue.type === 'GRAND_ENDING'
    ) {
      return 'RUN_TOGETHER';
    }
    return 'AWARD_CINEMATIC';
  }, [currentCue.type]);

  const activeBgmLabel =
    targetTrackKind === 'RUN_TOGETHER'
      ? '🎵 함께 달려간다 (반복 BGM)'
      : '🎬 시작전 Cinematic (시상 반복 BGM)';

  const applyLiveBgmVolumes = useCallback(() => {
    const mainAudio = bgmMainRef.current;
    const awardAudio = bgmAwardRef.current;
    if (!mainAudio || !awardAudio) return;

    const effectiveVol = sfxVolRef.current;
    const duck = bgmDuckFactorRef.current;
    const mainTarget = Math.max(0, Math.min(1, effectiveVol * 0.85 * duck));
    const awardBase = cueTypeRef.current === 'AWARD_INTRO_VIDEO' ? 0.95 : 0.68;
    const awardTarget = Math.max(0, Math.min(1, effectiveVol * awardBase * duck));

    if (bgmMainGainRef.current) {
      bgmMainGainRef.current.gain.value = mainTarget;
      mainAudio.volume = 1;
    } else {
      mainAudio.volume = mainTarget;
    }

    if (bgmAwardGainRef.current) {
      bgmAwardGainRef.current.gain.value = awardTarget;
      awardAudio.volume = 1;
    } else {
      awardAudio.volume = awardTarget;
    }
  }, []);

  // Initialize & pre-load BGM + Real Recorded SFX ONLY inside BroadcastProjectorView!
  useEffect(() => {
    const mainAudio = new Audio('./audio/bgm_run_together.mp3');
    mainAudio.loop = true;
    mainAudio.preload = 'auto';
    mainAudio.load();

    const awardAudio = new Audio('./audio/bgm_award_cinematic.mp3');
    awardAudio.loop = true;
    awardAudio.preload = 'auto';
    awardAudio.load(); // Pre-buffer trimmed track so Cue 4 hits immediately at 0.00s!

    bgmMainRef.current = mainAudio;
    bgmAwardRef.current = awardAudio;
    bgmMainGainRef.current = broadcastSfx.attachBgmGain(mainAudio);
    bgmAwardGainRef.current = broadcastSfx.attachBgmGain(awardAudio);

    broadcastSfx.preloadAll((duckFactor) => {
      bgmDuckFactorRef.current = duckFactor;
      applyLiveBgmVolumes();
    });

    return () => {
      broadcastSfx.dispose();
      bgmMainGainRef.current = null;
      bgmAwardGainRef.current = null;
      [mainAudio, awardAudio].forEach((a) => {
        a.pause();
        a.src = '';
      });
    };
  }, [applyLiveBgmVolumes]);

  const syncActiveBgmPlayback = useCallback(() => {
    const mainAudio = bgmMainRef.current;
    const awardAudio = bgmAwardRef.current;
    if (!mainAudio || !awardAudio) return;

    applyLiveBgmVolumes();

    if (bgmMuted) {
      mainAudio.pause();
      awardAudio.pause();
      return;
    }

    const trackChanged = prevTrackKindRef.current !== targetTrackKind;
    prevTrackKindRef.current = targetTrackKind;

    if (targetTrackKind === 'RUN_TOGETHER') {
      awardAudio.pause();
      if (trackChanged && currentCue.type === 'GRAND_ENDING') {
        mainAudio.currentTime = 0; // Fresh triumphant start of '함께 달려간다' on Grand Ending!
      }
      if (mainAudio.paused) {
        mainAudio.play().catch(() => {});
      }
    } else {
      mainAudio.pause();
      if (trackChanged) {
        awardAudio.currentTime = 0; // Trimmed '시작전 Cinematic' starts immediately on beat 1 at 0.00s!
      }
      if (awardAudio.paused) {
        awardAudio.play().catch(() => {});
      }
    }
  }, [targetTrackKind, currentCue.type, bgmMuted, applyLiveBgmVolumes]);

  useEffect(() => {
    syncActiveBgmPlayback();
  }, [syncActiveBgmPlayback, bgmVolume]);

  // Unlock browser/iPadOS autoplay seamlessly on first tap, click, or keydown
  useEffect(() => {
    const unlock = () => {
      broadcastSfx.unlockAudio();
      if (!bgmMuted) syncActiveBgmPlayback();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchend', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [bgmMuted, syncActiveBgmPlayback]);

  // ===========================================================================
  // GLOBAL KEYBOARD NAVIGATION (← / → / Space / F / H / N / M) — ZERO MOUSE NEEDED!
  // ===========================================================================
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape' && pseudoFullscreen) {
        e.preventDefault();
        setPseudoFullscreen(false);
        setHudVisible(true);
        return;
      }
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        goNextCue();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goPrevCue();
      } else if (e.key === 'Home') {
        e.preventDefault();
        setCueIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setCueIndex(cueDeck.length - 1);
      } else if (e.code === 'KeyF' || e.key === 'f' || e.key === 'F' || e.key === 'ㄹ') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.code === 'KeyH' || e.key === 'h' || e.key === 'H' || e.key === 'ㅗ') {
        e.preventDefault();
        setHudVisible((v) => !v);
      } else if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M' || e.key === 'ㅡ') {
        e.preventDefault();
        setBgmMuted((m) => !m);
      } else if (
        (e.code === 'KeyN' || e.key === 'n' || e.key === 'N' || e.key === 'ㅜ') &&
        currentCue.type === 'LANTERN_WALL'
      ) {
        e.preventDefault();
        simulateIncomingLanterns(e.shiftKey ? 3 : 1);
      } else if (
        (e.code === 'KeyP' || e.key === 'p' || e.key === 'P' || e.key === 'ㅔ') &&
        currentCue.type === 'LANTERN_WALL'
      ) {
        e.preventDefault();
        setStreamPaused((p) => !p);
      } else if (
        (e.code === 'KeyR' || e.key === 'r' || e.key === 'R' || e.key === 'ㄱ') &&
        (currentCue.type === 'AWARD_WINNER' || currentCue.type === 'RACE_SPOTLIGHT')
      ) {
        e.preventDefault();
        triggerAbsentRescue();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    goNextCue,
    goPrevCue,
    toggleFullscreen,
    pseudoFullscreen,
    currentCue.type,
    simulateIncomingLanterns,
    triggerAbsentRescue,
    cueDeck.length,
  ]);

  const isFireworksActive =
    (currentCue.type === 'AWARD_WINNER' &&
      (drawPhase === 'CHAMPION_EXPLOSION' ||
        (drawPhase === 'REVEALED' && topWinners[currentCue.winnerIdx]?.rank === 1))) ||
    (currentCue.type === 'RACE_LIVE' && countingPct >= 100) ||
    (currentCue.type === 'RACE_SPOTLIGHT' && currentCue.spotIdx === 0);

  // Touch Swipe Navigation for iPad / Tablet TV Mirroring (Swipe Left/Right to change cues, Tap Top Edge to toggle HUD)
  const handleStageTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const targetTag = (e.target as HTMLElement)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'SELECT' || targetTag === 'BUTTON') return;
    touchSwipeRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      t: performance.now(),
    };
  };

  const handleStageTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchSwipeRef.current;
    touchSwipeRef.current = null;
    if (!start || e.changedTouches.length === 0) return;

    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const dx = endX - start.x;
    const dy = endY - start.y;
    const dt = performance.now() - start.t;

    // Horizontal swipe -> Next / Prev Cue!
    if (dt < 750 && Math.abs(dx) >= 52 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      if (dx < 0) {
        goNextCue();
      } else {
        goPrevCue();
      }
      return;
    }

    // Quick tap near top 48px strip while HUD is hidden -> Toggle HUD bar on iPad!
    if (dt < 350 && Math.abs(dx) < 14 && Math.abs(dy) < 14 && endY <= 48 && !hudVisible) {
      setTopEdgeHud((v) => !v);
    }
  };

  return (
    <div
      ref={stageRef}
      onTouchStart={handleStageTouchStart}
      onTouchEnd={handleStageTouchEnd}
      className={`min-h-[100dvh] h-full bg-[#010e26] text-white flex flex-col justify-between overflow-hidden select-none ${
        pseudoFullscreen ? 'fixed inset-0 z-[100]' : 'relative'
      } ${isFullscreen && cursorHidden ? 'cursor-none' : ''}`}
    >
      {/* Fullscreen Fireworks Canvas INSIDE stageRef so it works 100% in Fullscreen! */}
      <FullscreenFireworksCanvas active={isFireworksActive} />

      {/* 10-Second 2D Motion Graphic Award Opening Film INSIDE stageRef! */}
      <IntroMotionGraphic
        active={currentCue.type === 'AWARD_INTRO_VIDEO'}
        yearLabel={yearLabel}
        onComplete={goNextCue}
      />

      {/* Brief 2.6-second helper toast on Fullscreen entry so operator always knows ESC / F */}
      {isFullscreen && fsHintVisible && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-black/75 border border-white/20 text-xs font-bold text-[#fde9a7] shadow-xl whitespace-nowrap"
        >
          전체화면 송출 중 · 좌우 스와이프/화살표: 장면이동 · 해제: ESC / F / 상단터치
        </div>
      )}

      {/* Operator HUD Bar (Auto-hidden in Fullscreen! Toggle with 'H' key or move cursor to top edge) */}
      {(hudVisible || topEdgeHud) && (
        <header className="relative z-50 bg-[#010b1f]/95 backdrop-blur-md border-b border-white/10 px-4 py-2.5">
          <div className="max-w-[96vw] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-black tracking-wider">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                CUE {cueIndex + 1} / {cueDeck.length}
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-[#fde9a7]">
                {currentCue.label}
              </span>
              <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-bold text-blue-200 bg-white/8 px-2.5 py-1 rounded-lg border border-white/10">
                <Keyboard className="w-3.5 h-3.5 text-[#fde9a7]" />
                <kbd className="px-1 bg-white/15 rounded">←</kbd>{' '}
                <kbd className="px-1 bg-white/15 rounded">→</kbd> 장면 ·{' '}
                <kbd className="px-1 bg-white/15 rounded">F</kbd> 전체화면 ·{' '}
                <kbd className="px-1 bg-white/15 rounded">M</kbd> 음악음소거 ·{' '}
                <kbd className="px-1 bg-white/15 rounded">R</kbd> 불참구출 ·{' '}
                <kbd className="px-1 bg-white/15 rounded">H</kbd> 바숨김
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {/* WCAG 1.4.2 Audio Control: Active BGM Indicator + Mute (M) + Volume Slider */}
              <div className="inline-flex items-center gap-1.5 bg-white/8 px-2.5 py-1 rounded-xl border border-white/15">
                <Music className="w-3.5 h-3.5 text-[#fde9a7] shrink-0" aria-hidden="true" />
                <span className="hidden md:inline text-[11px] font-bold text-[#fde9a7] whitespace-nowrap">
                  {activeBgmLabel}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBgmMuted((m) => !m);
                    (document.activeElement as HTMLElement | null)?.blur?.();
                  }}
                  aria-label={bgmMuted ? '배경음악 켜기 (M)' : '배경음악 음소거 (M)'}
                  className={`p-1 rounded-lg cursor-pointer transition ${
                    bgmMuted
                      ? 'bg-rose-600/80 text-white'
                      : 'hover:bg-white/15 text-[#fde9a7]'
                  }`}
                >
                  {bgmMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={bgmMuted ? 0 : Math.round(bgmVolume * 100)}
                  aria-label="배경음악 볼륨 조절"
                  onChange={(e) => {
                    const next = Number(e.target.value) / 100;
                    setBgmVolume(next);
                    if (next > 0 && bgmMuted) setBgmMuted(false);
                  }}
                  className="w-16 accent-[#f2c75c] cursor-pointer"
                />
              </div>
              {/* Quick Cue Jump Selector (when HUD is visible before worship) */}
              <select
                aria-label="큐 장면 바로 이동"
                value={cueIndex}
                onChange={(e) => {
                  setCueIndex(Number(e.target.value));
                  e.currentTarget.blur();
                }}
                className="rounded-lg bg-white/10 border border-[#fde9a7]/35 text-xs font-extrabold text-[#fde9a7] px-2 py-1.5"
              >
                {cueDeck.map((c, idx) => (
                  <option key={idx} value={idx} className="text-slate-900">
                    {idx + 1}. {c.label}
                  </option>
                ))}
              </select>

              {/* Quick Cutoff Config */}
              <select
                aria-label="본상 시상 인원"
                value={awardCutoffCount}
                onChange={(e) => {
                  setAwardCutoffCount(Number(e.target.value));
                  setCueIndex(0);
                }}
                className="rounded-lg bg-white/10 border border-white/15 text-xs font-bold text-white px-2 py-1.5"
              >
                <option value={1} className="text-slate-900">본상 TOP 1</option>
                <option value={3} className="text-slate-900">본상 TOP 3</option>
                <option value={5} className="text-slate-900">본상 TOP 5</option>
                <option value={10} className="text-slate-900">본상 TOP 10</option>
              </select>

              <select
                aria-label="화제표어 시상 인원"
                value={raceCutoff}
                onChange={(e) => setRaceCutoff(Number(e.target.value))}
                className="rounded-lg bg-white/10 border border-white/15 text-xs font-bold text-white px-2 py-1.5"
              >
                <option value={3} className="text-slate-900">화제상 TOP 3</option>
                <option value={5} className="text-slate-900">화제상 TOP 5</option>
                <option value={7} className="text-slate-900">화제상 TOP 7</option>
              </select>

              <div className="flex items-center gap-1 bg-white/8 p-0.5 rounded-xl border border-white/15">
                <button
                  type="button"
                  onClick={goPrevCue}
                  disabled={cueIndex === 0}
                  aria-label="이전 큐"
                  className="p-1.5 rounded-lg hover:bg-white/15 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNextCue}
                  disabled={cueIndex >= cueDeck.length - 1}
                  aria-label="다음 큐"
                  className="p-1.5 rounded-lg hover:bg-white/15 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl brand-gold-btn text-xs font-extrabold cursor-pointer"
              >
                {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
                {isFullscreen ? '전체화면 종료 (ESC / F)' : '전체화면 송출 (F)'}
              </button>

              {!isFullscreen && (
                <button
                  type="button"
                  onClick={onExit}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-rose-600/60 text-xs font-bold text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  나가기
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* ===================================================================== */}
      {/* CUE 1: PRE-OPEN WAITING SCREEN (18:00 이전 프로젝터 대기화면 + 현재시각) */}
      {/* ===================================================================== */}
      {currentCue.type === 'PRE_OPEN_WAITING' && (
        <section className="flex-1 zion-night-canvas relative flex flex-col justify-center items-center px-8 sm:px-14 lg:px-24 xl:px-[34dvh] py-4 xl:py-6 pb-8 overflow-hidden text-center">
          <div className="max-w-4xl 2xl:max-w-[1000px] w-full mx-auto space-y-3.5 xl:space-y-5 relative z-20">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full brand-gold-badge text-xs sm:text-base font-black tracking-wider">
                <Clock className="w-4 h-4" />
                COMING SOON · 12월 31일 PM 06:00 OPEN
              </span>

              <h1 className="text-[clamp(2rem,1.35rem+2.6vw,4.3rem)] font-black tracking-tight leading-[1.12] text-white">
                저녁 6시부터
                <br />
                <span className="text-gold-gradient">시온의 밤</span>이{'\u00A0'}열립니다
              </h1>

              <p className="text-base sm:text-xl xl:text-2xl text-blue-100/95 font-medium leading-snug">
                청랑이·청순이와 함께 한 해의 감사를 등불로{'\u00A0'}띄우고
                <br />
                <strong className="text-[#fde9a7] font-extrabold">{yearLabel} 신천지{'\u00A0'}표어</strong>를{'\u00A0'}맞춰보세요.
              </p>
            </div>

            {/* Wide 3-Pillar + QR Preview Glass Stage Card (Safely inside center channel & 810px height!) */}
            <div className="w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-[#011536]/75 backdrop-blur-md rounded-[2rem] p-4 sm:p-5 xl:p-6 border border-[#fde9a7]/35 shadow-2xl text-left">
              <div className="lg:col-span-8 space-y-2.5 xl:space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2.5 border-b border-white/12">
                  <span className="text-sm sm:text-base text-blue-200 font-bold">⏰ 참여 시간</span>
                  <strong className="text-base sm:text-xl xl:text-2xl font-black text-[#fde9a7]">
                    12월 31일 18:00 ~ 23:55
                  </strong>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2.5 border-b border-white/12">
                  <span className="text-sm sm:text-base text-blue-200 font-bold">✍️ 작성 횟수</span>
                  <strong className="text-base sm:text-xl xl:text-2xl font-black text-white">
                    각 항목 단 1회 확정{' '}
                    <span className="text-xs sm:text-sm font-semibold text-blue-200 whitespace-nowrap">
                      (수정 불가)
                    </span>
                  </strong>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-sm sm:text-base text-blue-200 font-bold">🏆 표어 시상</span>
                  <strong className="text-base sm:text-xl xl:text-2xl font-black text-[#fde9a7]">
                    송구영신예배 현장 참석 본인{'\u00A0'}한정
                  </strong>
                </div>
              </div>

              <div className="lg:col-span-4 flex flex-col items-center justify-center bg-white/95 text-[#0b1933] rounded-2xl p-3 shadow-xl border-2 border-[#f2c75c]">
                <span className="text-[11px] font-extrabold text-[#03317b] mb-1.5">
                  📱 미리 스캔해 대기하기
                </span>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="사전 대기 QR코드"
                    className="w-24 sm:w-28 xl:w-34 h-auto rounded-xl"
                  />
                )}
              </div>
            </div>

            {/* Center Open Space between Mascots: '조금만 기다려 주세요! ✨' + Live Clock right underneath! */}
            <div className="flex flex-col items-center gap-1.5">
              <p className="font-jua text-[clamp(1.5rem,1.05rem+1.8vw,2.75rem)] text-gold-gradient whitespace-nowrap drop-shadow-[0_6px_18px_rgba(0,0,0,0.6)]">
                조금만 기다려{'\u00A0'}주세요!{'\u00A0'}✨
              </p>

              <div className="inline-flex items-center gap-2.5 px-5 py-1.5 rounded-full bg-[#011333]/90 border-2 border-[#fde9a7]/50 shadow-2xl">
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0"
                />
                <span className="text-sm sm:text-base font-bold text-blue-200 whitespace-nowrap">
                  현재 시각
                </span>
                <time className="text-lg sm:text-xl xl:text-2xl font-black text-[#fde9a7] tabular-nums tracking-wider whitespace-nowrap">
                  {liveClock}
                </time>
              </div>
            </div>
          </div>

          <img
            src={CHEONGRANGI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute -bottom-6 -left-6 xl:-left-2 h-[30dvh] xl:h-[48dvh] min-h-[210px] max-h-[560px] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute -bottom-6 -right-6 xl:-right-2 h-[30dvh] xl:h-[48dvh] min-h-[210px] max-h-[560px] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
            style={{ animationDelay: '1.1s' }}
          />
        </section>
      )}

      {/* ===================================================================== */}
      {/* CUE 2: OPENING WALLPAPER + QR (iPad 4:3 & 16:9 Projector Responsive!)  */}
      {/* ===================================================================== */}
      {currentCue.type === 'OPENING_WALLPAPER' && (
        <section className="flex-1 zion-night-canvas relative flex items-center justify-center px-8 sm:px-14 lg:px-20 xl:px-[38dvh] pt-5 pb-28 xl:pb-32 overflow-hidden">
          <div className="max-w-4xl xl:max-w-[980px] 2xl:max-w-[1060px] mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-7 xl:gap-9 items-center relative z-20">
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <span className="inline-flex items-center gap-2 px-5 py-2 rounded-full brand-gold-badge text-sm sm:text-base font-black tracking-wide">
                <Sparkles className="w-4 h-4" />
                2026 YEAR-END ZION NIGHT · 거제교회
              </span>

              <h1 className="text-[clamp(2.15rem,1.35rem+2.5vw,4.2rem)] font-black tracking-tight leading-[1.14]">
                <span className="whitespace-nowrap">별빛으로{'\u00A0'}수놓는</span>
                <br />
                <span className="text-gold-gradient whitespace-nowrap">
                  신 43년 시온의{'\u00A0'}밤
                </span>
              </h1>

              <p className="text-lg sm:text-xl xl:text-2xl text-blue-100/90 leading-relaxed font-medium max-w-2xl mx-auto lg:mx-0">
                스마트폰으로 화면의 QR코드를{'\u00A0'}스캔해
                <br />
                <strong>올해의 감사 한마디{'\u00A0'}등불</strong>과{' '}
                <strong className="text-[#fde9a7]">{yearLabel} 신천지 예상{'\u00A0'}표어</strong>를{'\u00A0'}남겨주세요!
              </p>

              <div className="inline-flex items-center gap-6 bg-[#011538]/80 backdrop-blur-md border border-[#fde9a7]/35 rounded-3xl px-7 py-4.5 shadow-xl">
                <div>
                  <span className="text-xs sm:text-sm font-bold text-blue-200 block">실시간 참여 성도</span>
                  <strong className="text-2xl sm:text-4xl font-black text-[#fde9a7] whitespace-nowrap">
                    {participants.length}명 참여 중
                  </strong>
                </div>
                <div className="w-px h-11 bg-white/15" />
                <div>
                  <span className="text-xs sm:text-sm font-bold text-blue-200 block">입력 마감 시각</span>
                  <strong className="text-xl sm:text-3xl font-black text-white whitespace-nowrap">
                    23:55 마감
                  </strong>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center">
              <div className="bg-white/95 text-[#0b1933] rounded-[2.5rem] p-7 sm:p-9 shadow-[0_28px_70px_rgba(0,0,0,0.6)] border-2 border-[#f2c75c] text-center space-y-4 max-w-sm w-full">
                <span className="inline-block px-4 py-1.5 rounded-full bg-[#eef3fb] text-[#03317b] font-extrabold text-sm">
                  📱 카메라로 스캔하여 바로 입장
                </span>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="현장 참여 QR코드"
                    className="w-56 sm:w-64 h-auto mx-auto rounded-2xl"
                  />
                )}
                <p className="font-extrabold text-sm sm:text-base text-[#03317b] whitespace-nowrap">
                  1인 1회 확정 · 송구영신예배 현장 시상
                </p>
              </div>
            </div>
          </div>

          <img
            src={CHEONGRANGI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute -bottom-6 -left-6 xl:-left-3 h-[28dvh] xl:h-[44dvh] min-h-[200px] max-h-[540px] w-auto opacity-95 drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute -bottom-6 -right-6 xl:-right-3 h-[28dvh] xl:h-[44dvh] min-h-[200px] max-h-[540px] w-auto opacity-95 drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
            style={{ animationDelay: '1.1s' }}
          />
        </section>
      )}

      {/* ===================================================================== */}
      {/* CUE 3: LIVE LANTERN WALL (2-3 Arrival Spotlights + 3-Row Left Stream) */}
      {/* ===================================================================== */}
      {currentCue.type === 'LANTERN_WALL' && (
        <section className="flex-1 zion-night-canvas relative flex flex-col justify-between py-6 sm:py-9 overflow-hidden">
          <div className="relative z-20 text-center space-y-1.5 px-6">
            <div className="inline-flex items-center justify-center gap-3 flex-wrap">
              <span className="text-xs sm:text-sm font-extrabold tracking-[0.18em] text-[#fde9a7] uppercase">
                2026 ZION NIGHT · 총 {visibleMessages.length}개의 감사 등불 파노라마
                {arrivalQueue.length > 0 ? ` · 도착 대기 ${arrivalQueue.length}건` : ''}
              </span>

              {/* WCAG 2.2.2 Pause/Play control for continuous marquee motion */}
              <button
                type="button"
                onClick={() => {
                  setStreamPaused((p) => !p);
                  (document.activeElement as HTMLElement | null)?.blur?.();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#fde9a7]/30 text-[11px] font-bold text-[#fde9a7] cursor-pointer transition"
              >
                {streamPaused ? (
                  <>
                    <Play className="w-3 h-3" aria-hidden="true" />
                    흐름 재생 (P)
                  </>
                ) : (
                  <>
                    <Pause className="w-3 h-3" aria-hidden="true" />
                    흐름 일시정지 (P)
                  </>
                )}
              </button>
            </div>
            <h1 className="font-jua text-3xl sm:text-5xl text-white">
              거제교회 한 해를 돌아보며 <span className="text-gold-gradient">한마디!</span>
            </h1>
          </div>

          <div className="relative flex-1 flex flex-col justify-center my-3 w-full overflow-hidden">
            {/* 3-Row Seamless Leftward-Flowing Lantern Stream */}
            <div
              className={`w-full space-y-4 lantern-marquee-mask transition-all duration-500 ${
                activeArrival ? 'opacity-22 scale-[0.99] blur-[2px]' : 'opacity-100 scale-100'
              }`}
            >
              {lanternMarqueeRows.map((rowItems, rowIdx) => {
                if (rowItems.length === 0) return null;
                const durationSec = rowItems.length * 4.4 + rowIdx * 3.6;
                const doubled = [...rowItems, ...rowItems];

                return (
                  <div key={rowIdx} className="w-full overflow-hidden">
                    <div
                      className="lantern-marquee-track gap-4 pr-4"
                      data-paused={streamPaused || Boolean(activeArrival) ? 'true' : 'false'}
                      style={{ '--marquee-duration': `${durationSec}s` } as React.CSSProperties}
                    >
                      {doubled.map((p, idx) => {
                        const m = p.message!;
                        const txt = m.editedText ?? m.text;
                        const th = STICKER_THEMES[m.theme] || STICKER_THEMES.butter;
                        const fn = STICKER_FONTS[m.font] || STICKER_FONTS.gaegu;
                        const cardFontClass = getAdaptiveStickerSizeClass(
                          m.font,
                          txt.length,
                          'projectorGrid'
                        );
                        const isClone = idx >= rowItems.length;

                        return (
                          <article
                            key={`${p.id}-${rowIdx}-${idx}`}
                            aria-hidden={isClone ? 'true' : undefined}
                            className={`w-[300px] sm:w-[340px] xl:w-[368px] shrink-0 p-4 sm:p-5 rounded-2xl border-2 shadow-lg ${th.cardBg} ${th.cardBorder} min-h-[148px] xl:min-h-[162px] flex flex-col justify-between`}
                          >
                            <p
                              className={`${fn.className} ${cardFontClass} ${th.textColor} quote-balanced text-center my-auto`}
                            >
                              {formatKoreanText(txt)}
                            </p>
                            <span
                              className={`${fn.className} text-xs sm:text-sm ${th.subTextColor} text-right whitespace-nowrap mt-2.5`}
                            >
                              {formatAuthorSignature(p.department, p.name)}
                            </span>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {activeArrival && activeArrival.message && (() => {
              const m = activeArrival.message;
              const txt = m.editedText ?? m.text;
              const th = STICKER_THEMES[m.theme] || STICKER_THEMES.butter;
              const fn = STICKER_FONTS[m.font] || STICKER_FONTS.gaegu;
              const spotSizeClass = getAdaptiveStickerSizeClass(
                m.font,
                txt.length,
                'projectorSpotlight'
              );

              return (
                <div
                  key={`${activeArrival.id}-${arrivalQueue.length}`}
                  className="absolute inset-0 z-30 flex items-center justify-center p-4 pt-12"
                >
                  <div
                    className={`relative max-w-4xl w-full rounded-[2.5rem] p-8 sm:p-12 border-4 shadow-[0_30px_90px_rgba(0,0,0,0.8),0_0_80px_rgba(253,233,167,0.45)] ${th.cardBg} ${th.cardBorder}`}
                  >
                    <div className="absolute -top-5 left-1/2 -translate-x-1/2 px-6 py-1.5 rounded-full brand-gold-badge text-sm sm:text-base font-black shadow-xl whitespace-nowrap">
                      🏮 방금 도착한 따뜻한 한마디 등불!
                    </div>

                    <img
                      src={CHEONGSUNI_PEEK_SRC}
                      alt=""
                      aria-hidden="true"
                      className="hidden sm:block pointer-events-none absolute -top-16 right-8 h-22 w-auto drop-shadow-xl"
                    />

                    <div className={`rounded-3xl border-2 ${th.innerBorder} p-8 sm:p-12 space-y-6`}>
                      <p
                        className={`${fn.className} ${spotSizeClass} ${th.textColor} quote-balanced text-center`}
                      >
                        “{formatKoreanText(txt)}”
                      </p>
                      <p
                        className={`${fn.className} text-xl sm:text-3xl ${th.subTextColor} text-right whitespace-nowrap`}
                      >
                        {formatAuthorSignature(activeArrival.department, activeArrival.name)}
                      </p>
                    </div>

                    <div className="mt-5 h-2 w-full rounded-full bg-black/10 overflow-hidden">
                      <div
                        className="h-full bg-[#03317b]"
                        style={{
                          width: `${Math.max(0, 100 - (arrivalProgressMs / ARRIVAL_DURATION_MS) * 100)}%`,
                        }}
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
      {/* CUE 5 & 6..N: OFFICIAL MOTTO REVEAL & HANDS-FREE WINNER DRAWS         */}
      {/* ===================================================================== */}
      {(currentCue.type === 'AWARD_STANDBY' || currentCue.type === 'AWARD_WINNER') && (
        <section className="flex-1 zion-night-canvas relative flex flex-col justify-center px-6 sm:px-12 lg:px-24 xl:px-[34dvh] pt-6 pb-14 overflow-hidden">
          {/* FULL-SCREEN 1ST PLACE GOLDEN SUPERNOVA EXPLOSION! */}
          {currentCue.type === 'AWARD_WINNER' && drawPhase === 'CHAMPION_EXPLOSION' && (
            <div className="absolute inset-0 z-30 bg-[#01112e]/95 flex flex-col items-center justify-center text-center p-8 overflow-hidden">
              <div
                aria-hidden="true"
                className="absolute w-[180vmax] h-[180vmax] opacity-30 animate-[spin_14s_linear_infinite]"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(253,233,167,0.45) 0deg 10deg, transparent 10deg 24deg)',
                }}
              />
              <div className="relative z-20 space-y-6 animate-bounce">
                <span className="inline-block px-8 py-3 rounded-full brand-gold-badge text-xl sm:text-3xl font-black tracking-widest shadow-2xl">
                  👑 GRAND CHAMPION · 영광의 1위 탄생!! 👑
                </span>
                <h2 className="text-6xl sm:text-8xl xl:text-9xl font-black text-gold-gradient drop-shadow-[0_10px_40px_rgba(253,233,167,0.65)]">
                  대망의 1위 발표!
                </h2>
              </div>
              <div className="relative z-20 flex items-center justify-center gap-14 mt-8">
                <img src={CHEONGRANGI_AWARD_SRC} alt="" className="h-52 sm:h-68 w-auto drop-shadow-2xl" />
                <img src={CHEONGSUNI_SRC} alt="" className="h-52 sm:h-68 w-auto drop-shadow-2xl" />
              </div>
            </div>
          )}

          <div className="max-w-4xl 2xl:max-w-5xl mx-auto w-full space-y-7 relative z-20">
            {/* Official Motto Header Banner */}
            <div className="text-center space-y-2">
              <span className="inline-block px-5 py-1.5 rounded-full brand-gold-badge text-sm sm:text-base font-black tracking-wider">
                {yearLabel} 신천지 공식 표어
              </span>
              <h1 className="font-jua text-4xl sm:text-6xl xl:text-7xl text-gold-gradient drop-shadow quote-balanced">
                “{formatKoreanText(officialAnswer)}”
              </h1>
            </div>

            {/* Giant Arena Stage Card (Mascots placed outside on <section> so zero overlap with winner card!) */}
            <div className="brand-royal-hero rounded-[3rem] p-8 sm:p-14 text-center relative overflow-hidden min-h-[390px] xl:min-h-[440px] flex flex-col items-center justify-center">
              {currentCue.type === 'AWARD_STANDBY' && (
                <div className="space-y-5 max-w-3xl mx-auto relative z-20">
                  <h2 className="text-[clamp(2.1rem,1.4rem+2.8vw,4.3rem)] font-black text-white leading-[1.18]">
                    총 <span className="text-[#fde9a7]">{rankedEntries.length}개</span>의 예상 표어{'\u00A0'}중
                    <br />
                    영광의 수상자를{'\u00A0'}발표합니다!
                  </h2>
                  <p className="text-lg sm:text-2xl text-blue-200 font-semibold">
                    단어(45%) · 어순(25%) · 조사(15%) · 띄어쓰기(15%) 정밀 채점{'\u00A0'}결과
                  </p>
                </div>
              )}

              {currentCue.type === 'AWARD_WINNER' &&
                drawPhase === 'ROLLING' &&
                rankedEntries[rollingMottoIdx] && (
                  <div className="space-y-6 max-w-3xl w-full mx-auto relative z-20">
                    <span className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-amber-400 text-slate-950 font-black text-lg sm:text-2xl animate-bounce">
                      🥁 두구두구...{' '}
                      {topWinners[currentCue.winnerIdx]?.isTied
                        ? `공동 ${topWinners[currentCue.winnerIdx]?.rank}위`
                        : `${topWinners[currentCue.winnerIdx]?.rank}위`}{' '}
                      주인공 추첨 중!!
                    </span>
                    <div className="bg-[#011230]/90 border-4 border-[#fde9a7] rounded-[2.5rem] px-8 py-12 shadow-2xl">
                      <p
                        className={`font-jua ${getAdaptiveMottoSizeClass(
                          rankedEntries[rollingMottoIdx].mottoText.length,
                          'projectorHero'
                        )} text-[#fde9a7] tracking-wide quote-balanced`}
                      >
                        “{formatKoreanText(rankedEntries[rollingMottoIdx].mottoText)}”
                      </p>
                      <p className="text-xl sm:text-3xl text-blue-200 mt-4 font-bold">
                        {rankedEntries[rollingMottoIdx].department} · ???
                      </p>
                    </div>
                  </div>
                )}

              {currentCue.type === 'AWARD_WINNER' &&
                drawPhase === 'REVEALED' &&
                topWinners[currentCue.winnerIdx] && (() => {
                  const slotIdx = currentCue.winnerIdx;
                  const baseSlotWinner = topWinners[slotIdx];
                  const activeWinner = mainSlotOverrides[slotIdx] ?? baseSlotWinner;
                  const isRescuedSlot = Boolean(rescuedSlotKeys[`MAIN:${slotIdx}`]);
                  const isFirst = baseSlotWinner.rank === 1;
                  const medal =
                    baseSlotWinner.rank === 1
                      ? '🥇'
                      : baseSlotWinner.rank === 2
                      ? '🥈'
                      : baseSlotWinner.rank === 3
                      ? '🥉'
                      : '🏅';
                  const slotTitle = baseSlotWinner.isTied
                    ? `공동 ${baseSlotWinner.rank}위`
                    : `영광의 ${baseSlotWinner.rank}위`;
                  const isThisSlotAnimating =
                    rescueAnim.targetKind === 'MAIN' && rescueAnim.slotIdx === slotIdx;

                  if (isThisSlotAnimating && rescueAnim.phase === 'PULLING' && rescueAnim.incoming) {
                    return (
                      <div className="space-y-5 max-w-3xl w-full mx-auto relative z-20 py-2">
                        <div className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-amber-400 text-slate-950 font-black text-base sm:text-2xl shadow-2xl animate-bounce">
                          🚨 현장 불참 발생! 청랑이·청순이가 차순위 주인공을 빼내옵니다!!
                        </div>

                        <div className="relative flex items-center justify-center gap-3 sm:gap-6 pt-2">
                          {/* Left Tugging Cheongrangi */}
                          <div className="flex flex-col items-center shrink-0 mascot-tug-left">
                            <span className="px-3.5 py-1 rounded-2xl bg-white text-[#03317b] font-black text-xs sm:text-sm shadow-lg mb-1.5 whitespace-nowrap">
                              “영차! 영차! 여기 계셨군요!!”
                            </span>
                            <img
                              src={CHEONGRANGI_AWARD_SRC}
                              alt=""
                              className="h-28 sm:h-40 w-auto drop-shadow-2xl"
                            />
                          </div>

                          {/* Peeking Golden Mystery Card Pulled Out from Backstage */}
                          <div className="capsule-peek-shake bg-gradient-to-b from-[#fde9a7] via-[#fff7db] to-white text-[#0b1933] rounded-[2.25rem] px-6 py-7 sm:px-10 sm:py-9 border-4 border-[#f2c75c] shadow-[0_24px_70px_rgba(242,199,92,0.55)] max-w-md w-full space-y-2.5">
                            <span className="inline-block px-4 py-1 rounded-full bg-[#03317b] text-[#fde9a7] text-xs sm:text-sm font-black tracking-wider">
                              🥁 대기석 긴급 구출 중...
                            </span>
                            <p className="font-jua text-2xl sm:text-4xl text-[#03317b]">
                              “과연 행운의 주인공은?!”
                            </p>
                            <p className="text-base sm:text-xl font-extrabold text-amber-800">
                              힌트 : {rescueAnim.incoming.department} 성도님 ✨
                            </p>
                          </div>

                          {/* Right Tugging Cheongsuni */}
                          <div className="flex flex-col items-center shrink-0 mascot-tug-right">
                            <span className="px-3.5 py-1 rounded-2xl bg-white text-rose-700 font-black text-xs sm:text-sm shadow-lg mb-1.5 whitespace-nowrap">
                              “얼른 나오세요~ 상 받으셔야죠!”
                            </span>
                            <img
                              src={CHEONGSUNI_SRC}
                              alt=""
                              className="h-28 sm:h-40 w-auto drop-shadow-2xl"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const wRaw =
                    isThisSlotAnimating && rescueAnim.phase === 'EXITING' && rescueAnim.outgoing
                      ? rescueAnim.outgoing
                      : activeWinner;
                  const w =
                    rankedEntries.find((e) => e.participantId === wRaw.participantId) ?? wRaw;

                  return (
                    <div
                      key={`${w.participantId}-${isThisSlotAnimating ? rescueAnim.phase : 'IDLE'}`}
                      className={`space-y-5 max-w-3xl w-full mx-auto relative z-20 ${
                        isThisSlotAnimating && rescueAnim.phase === 'EXITING'
                          ? 'absent-card-exit'
                          : isThisSlotAnimating && rescueAnim.phase === 'POPPED'
                          ? 'rescued-winner-pop'
                          : ''
                      }`}
                    >
                      <div className="flex flex-col items-center gap-2">
                        {isRescuedSlot && !(isThisSlotAnimating && rescueAnim.phase === 'EXITING') && (
                          <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg">
                            🐯🎀 청랑·청순 긴급 구출 성공! · 행운의 차순위 현장 승계 (전체 {w.rank}위)
                          </span>
                        )}
                        {w.calledOnStage && !(isThisSlotAnimating && rescueAnim.phase === 'EXITING') && (
                          <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-sky-300 text-slate-950 font-black text-xs sm:text-sm shadow-lg">
                            🎤 단상 현장 참석 · 호명 확인 완료!
                          </span>
                        )}
                        <div
                          className={`inline-flex items-center gap-2 px-8 py-3 rounded-full brand-gold-badge font-black shadow-2xl ${
                            isFirst ? 'text-xl sm:text-3xl scale-105' : 'text-lg sm:text-2xl'
                          }`}
                        >
                          {medal} 축하합니다! {slotTitle}
                          {isRescuedSlot ? ' (현장 승계)' : ''} · {w.score.total}점
                        </div>
                      </div>

                      <div
                        className={`relative bg-white text-[#0b1933] rounded-[2.75rem] p-8 sm:p-12 shadow-[0_28px_80px_rgba(0,0,0,0.65)] border-4 ${
                          isFirst ? 'border-[#f2c75c] ring-8 ring-[#fde9a7]/35' : 'border-[#e5b446]'
                        } space-y-4`}
                      >
                        {isThisSlotAnimating && rescueAnim.phase === 'EXITING' && (
                          <div className="absolute inset-0 z-30 rounded-[2.5rem] bg-rose-950/80 backdrop-blur-xs flex items-center justify-center p-6">
                            <span className="px-7 py-3.5 rounded-3xl bg-rose-600 text-white font-black text-xl sm:text-3xl border-4 border-white shadow-2xl -rotate-3">
                              🏃 현장 불참! 다음 순위 성도님께 기회가 넘어갑니다~💨
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-center gap-4 flex-wrap">
                          <span className="px-6 py-2 rounded-full bg-[#03317b] text-[#fde9a7] text-xl sm:text-3xl font-extrabold whitespace-nowrap">
                            {w.department}
                          </span>
                          <strong className="text-4xl sm:text-6xl font-black text-[#0b1933] whitespace-nowrap">
                            {w.name}{'\u00A0'}성도님
                          </strong>
                        </div>
                        <p
                          className={`font-jua ${getAdaptiveMottoSizeClass(
                            w.mottoText.length,
                            'projectorHero'
                          )} text-[#03317b] quote-balanced pt-2`}
                        >
                          “{formatKoreanText(w.mottoText)}”
                        </p>
                        <p className="text-sm sm:text-xl text-slate-500 font-extrabold pt-2">
                          핵심어 {w.score.keywordScore}/45 · 어순 {w.score.orderScore}/25 · 조사{' '}
                          {w.score.particleScore}/15 · 띄어쓰기 {w.score.spacingScore}/15
                        </p>
                      </div>
                    </div>
                  );
                })()}
            </div>

            {/* Subtle Live Absentee Rescue Bar with 2-Tap Accidental Touch Guard */}
            {currentCue.type === 'AWARD_WINNER' && drawPhase === 'REVEALED' && (
              <div className="flex items-center justify-center gap-2.5 pt-1 relative z-30">
                <button
                  type="button"
                  onClick={handleGuardedRescueTap}
                  disabled={rescueAnim.phase === 'EXITING' || rescueAnim.phase === 'PULLING'}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs sm:text-sm font-extrabold shadow-lg transition cursor-pointer disabled:opacity-45 ${
                    rescueTouchArmed === 'RESCUE'
                      ? 'bg-rose-600 border-white text-white ring-2 ring-amber-300 animate-pulse'
                      : 'bg-[#021436]/85 hover:bg-rose-700/90 border-[#fde9a7]/35 text-[#fde9a7] hover:text-white'
                  }`}
                >
                  <UserX className="w-4 h-4" />
                  <span>
                    {rescueTouchArmed === 'RESCUE'
                      ? '👆 실수 방지 : 한 번 더 터치 시 청랑·청순 출동!'
                      : '현장 불참 · 청랑·청순 차순위 구출 (R)'}
                  </span>
                </button>
                {hasAnyAbsentHistory && (
                  <button
                    type="button"
                    onClick={handleGuardedResetTap}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition cursor-pointer ${
                      rescueTouchArmed === 'RESET'
                        ? 'bg-amber-400 border-white text-slate-950 font-extrabold'
                        : 'bg-white/10 hover:bg-white/20 border-white/20 text-blue-100'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {rescueTouchArmed === 'RESET' ? '👆 한 번 더 터치해 초기화' : '불참 초기화'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Mascots cleanly flanking outside the stage card (jump inside stage during PULLING!) */}
          {!(rescueAnim.targetKind === 'MAIN' && rescueAnim.phase === 'PULLING') && (
            <>
              <img
                src={CHEONGRANGI_AWARD_SRC}
                alt=""
                aria-hidden="true"
                className={`hidden lg:block pointer-events-none absolute -bottom-6 -left-6 xl:-left-2 h-[28dvh] xl:h-[45dvh] min-h-[200px] max-h-[540px] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 ${
                  currentCue.type === 'AWARD_WINNER' && drawPhase === 'ROLLING'
                    ? 'animate-bounce'
                    : 'mascot-bob'
                }`}
              />
              <img
                src={CHEONGSUNI_SRC}
                alt=""
                aria-hidden="true"
                className={`hidden lg:block pointer-events-none absolute -bottom-6 -right-6 xl:-right-2 h-[28dvh] xl:h-[45dvh] min-h-[200px] max-h-[540px] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 ${
                  currentCue.type === 'AWARD_WINNER' && drawPhase === 'ROLLING'
                    ? 'animate-bounce'
                    : 'mascot-bob'
                }`}
              />
            </>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* CUE: SECRET SURPRISE RANKING RACE STANDBY                             */}
      {/* ===================================================================== */}
      {currentCue.type === 'RACE_STANDBY' && (
        <section className="flex-1 zion-night-canvas relative flex items-center justify-center px-8 sm:px-14 lg:px-24 xl:px-[34dvh] pt-10 pb-20 text-center overflow-hidden">
          <div className="max-w-4xl mx-auto space-y-6 relative z-20">
            <span className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-rose-600 text-white text-base sm:text-xl font-black tracking-wider shadow-xl">
              <Sparkles className="w-5 h-5" /> SURPRISE SPECIAL AWARD
            </span>
            <h1 className="text-[clamp(2.4rem,1.55rem+3.2vw,4.9rem)] font-black text-white leading-[1.14]">
              잠깐! 여기서 끝이{'\u00A0'}아닙니다!
              <br />
              <span className="text-gold-gradient">화제 &amp; 센스 표어 랭킹{'\u00A0'}쇼</span>
            </h1>
            <p className="text-xl sm:text-2xl xl:text-3xl text-blue-100/90 font-bold">
              성도님들의 미소와 공감을 자아낸 예상 밖의 명작 표어들을{'\u00A0'}공개합니다!
            </p>
          </div>
          <img
            src={CHEONGRANGI_AWARD_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute -bottom-6 -left-6 xl:-left-2 h-[28dvh] xl:h-[45dvh] min-h-[200px] max-h-[540px] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute -bottom-6 -right-6 xl:-right-2 h-[28dvh] xl:h-[45dvh] min-h-[200px] max-h-[540px] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
            style={{ animationDelay: '1.1s' }}
          />
        </section>
      )}

      {/* ===================================================================== */}
      {/* CUE: HANDS-FREE LIVE RANKING RACE (Auto-starts 0% -> 100%!)           */}
      {/* ===================================================================== */}
      {currentCue.type === 'RACE_LIVE' && (
        <section className="flex-1 bg-gradient-to-b from-[#040d21] via-[#07193d] to-[#040d21] relative flex flex-col justify-between p-6 sm:p-10 overflow-hidden">
          <div className="max-w-[92vw] 2xl:max-w-[1560px] mx-auto w-full bg-[#0a1e47]/90 border border-[#f2c75c]/45 rounded-3xl p-5 sm:px-8 flex flex-wrap items-center justify-between gap-4 shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="px-4 py-2 rounded-2xl bg-rose-600 text-white font-black text-sm tracking-wider flex items-center gap-1.5 shadow-lg">
                <Tv className="w-4 h-4" />
                RANKING SHOW LIVE
              </div>
              <h1 className="text-2xl sm:text-4xl font-black text-white">
                시온의 밤 <span className="text-gold-gradient">화제 & 센스 표어 실시간 랭킹 레이스</span>
              </h1>
            </div>

            <div className="bg-[#041029] px-6 py-2 rounded-2xl border border-[#fde9a7]/40 text-right">
              <span className="text-xs font-bold text-blue-300 block">실시간 집계 진행률</span>
              <strong className="text-2xl sm:text-4xl font-black text-[#fde9a7] tabular-nums">
                {countingPct.toFixed(1)}%
              </strong>
            </div>
          </div>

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
                      <span className="text-xs sm:text-sm font-black text-[#fde9a7] px-4 py-0.5 rounded-full bg-[#091e47] border border-[#fde9a7]/40">
                        ▲ 특별 시상권 커트라인 (TOP {raceCutoff}) ▲
                      </span>
                      <div className="flex-1 border-t border-dashed border-amber-400/60" />
                    </div>
                  )}

                  <div
                    className={`w-full rounded-2xl p-3.5 sm:px-6 border transition-all duration-300 relative overflow-hidden ${
                      isConfirmed
                        ? 'bg-[#0d275c] border-[#f2c75c] ring-2 ring-[#f2c75c]/50'
                        : inWinnerZone
                        ? 'bg-[#091e47]/90 border-blue-400/35'
                        : 'bg-[#06132e]/80 border-white/10 opacity-80'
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
                          <p className="font-jua text-xl sm:text-3xl text-white truncate mt-0.5">
                            “{cand.mottoText}”
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <strong className="text-xl sm:text-3xl font-black text-[#fde9a7] tabular-nums">
                          {cand.currentPoints}
                        </strong>
                        <span className="text-xs text-blue-200 block font-bold">화제지수</span>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>

          <div className="max-w-[92vw] 2xl:max-w-[1560px] mx-auto w-full bg-[#03112b] border border-white/15 rounded-2xl px-5 py-3 flex items-center gap-3 text-sm sm:text-lg">
            <span className="px-3 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-xs shrink-0">
              LIVE 중계
            </span>
            <p className="text-blue-100 font-bold truncate">
              {countingPct < 100
                ? `실시간 집계 중 (${countingPct.toFixed(0)}%) — 현재 1위 ‘${
                    liveRaceStandings[0]?.mottoText ?? ''
                  }’ (${liveRaceStandings[0]?.department} ${liveRaceStandings[0]?.name}) 질주 중!`
                : `집계 100% 완료! 영광의 화제표어 TOP ${raceCutoff}건이 최종 확정되었습니다!`}
            </p>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* CUE: FULL-SCREEN INDIVIDUAL SPOTLIGHT FOR TOP FUNNY/POPULAR WINNERS   */}
      {/* ===================================================================== */}
      {currentCue.type === 'RACE_SPOTLIGHT' && finalRaceStandings[currentCue.spotIdx] && (() => {
        const slotIdx = currentCue.spotIdx;
        const activeEntry = spotSlotOverrides[slotIdx] ?? finalRaceStandings[slotIdx];
        const isRescuedSpot = Boolean(rescuedSlotKeys[`SPOT:${slotIdx}`]);
        const isThisSpotAnimating =
          rescueAnim.targetKind === 'SPOTLIGHT' && rescueAnim.slotIdx === slotIdx;
        const entry =
          isThisSpotAnimating && rescueAnim.phase === 'EXITING' && rescueAnim.outgoing
            ? rescueAnim.outgoing
            : activeEntry;

        return (
          <section className="flex-1 zion-night-canvas relative flex flex-col items-center justify-center px-8 sm:px-14 lg:px-24 xl:px-[34dvh] pt-8 pb-12 overflow-hidden gap-5">
            <div className="max-w-4xl 2xl:max-w-[1000px] w-full brand-royal-hero rounded-[3rem] p-10 sm:p-14 text-center relative overflow-hidden space-y-6 z-20 min-h-[380px] flex flex-col items-center justify-center">
              {isThisSpotAnimating && rescueAnim.phase === 'PULLING' && rescueAnim.incoming ? (
                <div className="space-y-5 max-w-3xl w-full mx-auto relative z-20 py-2">
                  <div className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-amber-400 text-slate-950 font-black text-base sm:text-2xl shadow-2xl animate-bounce">
                    🚨 아앗 현장 불참! 청랑이·청순이가 다음 화제표어 주인공을 모셔옵니다!!
                  </div>

                  <div className="relative flex items-center justify-center gap-3 sm:gap-6 pt-2">
                    <div className="flex flex-col items-center shrink-0 mascot-tug-left">
                      <span className="px-3.5 py-1 rounded-2xl bg-white text-[#03317b] font-black text-xs sm:text-sm shadow-lg mb-1.5 whitespace-nowrap">
                        “영차! 영차! 센스쟁이 성도님 발견!!”
                      </span>
                      <img
                        src={CHEONGRANGI_AWARD_SRC}
                        alt=""
                        className="h-28 sm:h-40 w-auto drop-shadow-2xl"
                      />
                    </div>

                    <div className="capsule-peek-shake bg-gradient-to-b from-[#fde9a7] via-[#fff7db] to-white text-[#0b1933] rounded-[2.25rem] px-6 py-7 sm:px-10 sm:py-9 border-4 border-[#f2c75c] shadow-[0_24px_70px_rgba(242,199,92,0.55)] max-w-md w-full space-y-2.5">
                      <span className="inline-block px-4 py-1 rounded-full bg-[#03317b] text-[#fde9a7] text-xs sm:text-sm font-black tracking-wider">
                        🥁 대기석 차순위 구출 중...
                      </span>
                      <p className="font-jua text-2xl sm:text-4xl text-[#03317b]">
                        “다음 행운의 특별상은 누구?!”
                      </p>
                      <p className="text-base sm:text-xl font-extrabold text-amber-800">
                        힌트 : {rescueAnim.incoming.department} 성도님 ✨
                      </p>
                    </div>

                    <div className="flex flex-col items-center shrink-0 mascot-tug-right">
                      <span className="px-3.5 py-1 rounded-2xl bg-white text-rose-700 font-black text-xs sm:text-sm shadow-lg mb-1.5 whitespace-nowrap">
                        “꽉 잡았어요~ 나와주세요!!”
                      </span>
                      <img
                        src={CHEONGSUNI_SRC}
                        alt=""
                        className="h-28 sm:h-40 w-auto drop-shadow-2xl"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  key={`${entry.participantId}-${isThisSpotAnimating ? rescueAnim.phase : 'IDLE'}`}
                  className={`w-full space-y-6 relative ${
                    isThisSpotAnimating && rescueAnim.phase === 'EXITING'
                      ? 'absent-card-exit'
                      : isThisSpotAnimating && rescueAnim.phase === 'POPPED'
                      ? 'rescued-winner-pop'
                      : ''
                  }`}
                >
                  {isThisSpotAnimating && rescueAnim.phase === 'EXITING' && (
                    <div className="absolute inset-0 z-30 rounded-[2.5rem] bg-rose-950/80 backdrop-blur-xs flex items-center justify-center p-6">
                      <span className="px-7 py-3.5 rounded-3xl bg-rose-600 text-white font-black text-xl sm:text-3xl border-4 border-white shadow-2xl -rotate-3">
                        🏃 현장 불참! 다음 화제표어 성도님께 찬스 이동~💨
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col items-center gap-2">
                    {isRescuedSpot && !(isThisSpotAnimating && rescueAnim.phase === 'EXITING') && (
                      <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg">
                        🐯🎀 청랑·청순 긴급 구출 성공! · 행운의 차순위 특별상 주인공!
                      </span>
                    )}
                    <span className="inline-flex items-center gap-2 px-6 py-2 rounded-full brand-gold-badge text-base sm:text-xl font-black">
                      <Award className="w-5 h-5" /> 화제 · 센스 표어 특별상 TOP {slotIdx + 1}
                      {isRescuedSpot ? ' (현장 승계)' : ''}
                    </span>
                  </div>

                  <p
                    className={`font-jua ${getAdaptiveMottoSizeClass(
                      entry.mottoText.length,
                      'projectorSpotlight'
                    )} text-white quote-balanced py-4 max-w-3xl mx-auto relative z-20`}
                  >
                    “<span className="text-gold-gradient">{formatKoreanText(entry.mottoText)}</span>”
                  </p>

                  <div className="inline-flex items-center gap-4 px-8 py-3.5 rounded-full bg-white text-[#0b1933] shadow-2xl relative z-20">
                    <span className="px-4 py-1 rounded-full bg-[#03317b] text-[#fde9a7] text-lg sm:text-2xl font-extrabold whitespace-nowrap">
                      {entry.department}
                    </span>
                    <strong className="text-3xl sm:text-5xl font-black whitespace-nowrap">
                      {entry.name}{'\u00A0'}성도님
                    </strong>
                  </div>
                </div>
              )}
            </div>

            {/* Subtle Live Absentee Rescue Bar for Special Spotlight with 2-Tap Touch Guard */}
            <div className="flex items-center justify-center gap-2.5 relative z-30">
              <button
                type="button"
                onClick={handleGuardedRescueTap}
                disabled={rescueAnim.phase === 'EXITING' || rescueAnim.phase === 'PULLING'}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs sm:text-sm font-extrabold shadow-lg transition cursor-pointer disabled:opacity-45 ${
                  rescueTouchArmed === 'RESCUE'
                    ? 'bg-rose-600 border-white text-white ring-2 ring-amber-300 animate-pulse'
                    : 'bg-[#021436]/85 hover:bg-rose-700/90 border-[#fde9a7]/35 text-[#fde9a7] hover:text-white'
                }`}
              >
                <UserX className="w-4 h-4" />
                <span>
                  {rescueTouchArmed === 'RESCUE'
                    ? '👆 실수 방지 : 한 번 더 터치 시 청랑·청순 출동!'
                    : '현장 불참 · 청랑·청순 차순위 구출 (R)'}
                </span>
              </button>
              {hasAnyAbsentHistory && (
                <button
                  type="button"
                  onClick={handleGuardedResetTap}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition cursor-pointer ${
                    rescueTouchArmed === 'RESET'
                      ? 'bg-amber-400 border-white text-slate-950 font-extrabold'
                      : 'bg-white/10 hover:bg-white/20 border-white/20 text-blue-100'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {rescueTouchArmed === 'RESET' ? '👆 한 번 더 터치해 초기화' : '불참 초기화'}
                  </span>
                </button>
              )}
            </div>

            {!(isThisSpotAnimating && rescueAnim.phase === 'PULLING') && (
              <>
                <img
                  src={CHEONGRANGI_AWARD_SRC}
                  alt=""
                  aria-hidden="true"
                  className="hidden lg:block pointer-events-none absolute -bottom-6 -left-6 xl:-left-2 h-[28dvh] xl:h-[45dvh] min-h-[200px] max-h-[540px] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
                />
                <img
                  src={CHEONGSUNI_SRC}
                  alt=""
                  aria-hidden="true"
                  className="hidden lg:block pointer-events-none absolute -bottom-6 -right-6 xl:-right-2 h-[28dvh] xl:h-[45dvh] min-h-[200px] max-h-[540px] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
                  style={{ animationDelay: '1.1s' }}
                />
              </>
            )}
          </section>
        );
      })()}

      {/* ===================================================================== */}
      {/* FINAL CUE: OFFICIAL MOTTO GRAND ENDING SCREEN (표어 입력 엔딩 화면!)   */}
      {/* ===================================================================== */}
      {currentCue.type === 'GRAND_ENDING' && (
        <section className="flex-1 zion-night-canvas relative flex items-center justify-center px-8 sm:px-14 lg:px-24 xl:px-[35dvh] pt-6 pb-16 xl:pb-24 overflow-hidden text-center">
          {/* Warm Golden Radial Aura */}
          <div
            aria-hidden="true"
            className="absolute w-[110vmin] h-[110vmin] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(253,233,167,0.24) 0%, rgba(229,180,70,0.08) 42%, transparent 70%)',
            }}
          />

          <div className="max-w-4xl 2xl:max-w-[1020px] w-full relative z-20 space-y-6">
            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-2 px-6 py-2 rounded-full brand-gold-badge text-sm sm:text-xl font-black tracking-[0.2em] shadow-xl">
                <Sparkles className="w-5 h-5" />
                HAPPY NEW YEAR · {yearLabel} 신천지 공식 표어
              </span>
              <p className="text-lg sm:text-2xl text-blue-200 font-extrabold tracking-widest">
                신천지예수교 거제교회 · 송구영신 시온의 밤
              </p>
            </div>

            {/* Monumental Official Motto Crest */}
            <div className="brand-royal-hero rounded-[3.25rem] px-8 py-10 sm:px-14 sm:py-14 border-2 border-[#f2c75c] shadow-[0_30px_90px_rgba(0,0,0,0.65),0_0_70px_rgba(242,199,92,0.28)] space-y-5 mx-auto">
              <span className="inline-block text-base sm:text-2xl font-black text-[#fde9a7] tracking-[0.18em]">
                ✦ {yearLabel} 신천지 약속의 표어 ✦
              </span>

              <h1 className="font-jua text-[clamp(2.6rem,1.9rem+3.8vw,6rem)] leading-[1.15] text-gold-gradient drop-shadow-[0_8px_30px_rgba(253,233,167,0.45)] quote-balanced">
                “{formatKoreanText(officialAnswer || '사명완수의 해')}”
              </h1>

              <div className="w-28 h-1 mx-auto rounded-full bg-gradient-to-r from-transparent via-[#fde9a7] to-transparent opacity-80" />

              <p className="text-lg sm:text-2xl text-blue-100/95 font-semibold leading-relaxed pt-1">
                올 한 해 함께해주신 모든 거제교회 성도님 감사합니다.
                <br />
                새해 신천지 표어 아래 하나님의 은혜와 승리가 가득하시길{'\u00A0'}소망합니다! ✨
              </p>
            </div>
          </div>

          <img
            src={CHEONGRANGI_AWARD_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute -bottom-6 -left-6 xl:-left-2 h-[30dvh] xl:h-[50dvh] min-h-[210px] max-h-[600px] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute -bottom-6 -right-6 xl:-right-2 h-[30dvh] xl:h-[50dvh] min-h-[210px] max-h-[600px] w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
            style={{ animationDelay: '1.2s' }}
          />
        </section>
      )}
    </div>
  );
};
