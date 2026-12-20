import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Heart,
  Keyboard,
  Lock,
  Maximize,
  Minimize,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Trophy,
  Tv,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  buildBroadcastCueDeck,
  computeLiveMottoPools,
  DEFAULT_LANTERN_WALL_CUE_INDEX,
  type CueItem,
} from '../lib/broadcastCues';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_PEEK_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import { broadcastSfx } from '../lib/soundEffects';
import { OneShotFadeAudioEngine } from '../lib/showCueSheet';
import {
  formatAuthorSignature,
  formatKoreanText,
  getAdaptiveMottoSizeClass,
  getAdaptiveStickerSizeClass,
  STICKER_FONTS,
  STICKER_THEMES,
} from '../lib/styles';
import {
  computeTalentAwards,
  GRAND_AWARD_TITLE,
  MOTTO_EMPATHY_TITLE,
  MOTTO_PROPHET_TITLE,
} from '../lib/talentScoring';
import type {
  BroadcastRemoteState,
  CueAudioMeta,
  EventPhase,
  ParticipantRecord,
  RankedMottoEntry,
  TalentState,
} from '../lib/types';
import { useEventTimers } from '../lib/useCountdown';
import { IntroMotionGraphic } from './IntroMotionGraphic';
import { TalentAwardIntroGraphic } from './TalentAwardIntroGraphic';

interface BroadcastProjectorViewProps {
  yearLabel: string;
  officialAnswer: string;
  participants: ParticipantRecord[];
  rankedEntries: RankedMottoEntry[];
  talentState: TalentState;
  remoteState: BroadcastRemoteState;
  audioCatalog?: Record<string, CueAudioMeta>;
  onNotifyCueAudioEnded?: (slotId: string) => void;
  onUpdateRemoteState: (patch: Partial<BroadcastRemoteState>) => void;
  joinUrl: string;
  cleanWindowMode?: boolean;
  isSampleMode?: boolean;
  isLiveAutoSchedule?: boolean;
  effectivePhase?: EventPhase;
  onMarkAbsent?: (participantId: string) => void;
  onClearAllAbsent?: () => void;
  onExit: () => void;
}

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
  talentState,
  remoteState,
  audioCatalog = {},
  onNotifyCueAudioEnded,
  onUpdateRemoteState,
  joinUrl,
  cleanWindowMode = false,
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
  const [hudVisible, setHudVisible] = useState(!cleanWindowMode);
  const [topEdgeHud, setTopEdgeHud] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(cleanWindowMode);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const touchSwipeRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const timers = useEventTimers(isSampleMode);
  const isDeadlineClosed = effectivePhase === 'CLOSED_WAITING' || effectivePhase === 'ANNOUNCED';

  const awardCutoffCount = remoteState.awardCutoffCount || 3;
  const empathyCutoffCount = remoteState.empathyCutoffCount || 3;
  const bgmVolume = remoteState.bgmVolume ?? 0.75;
  const bgmDissolveMuted = Boolean(remoteState.bgmDissolveMuted);
  const streamPaused = Boolean(remoteState.streamPaused);
  const backdropOverlayOn = Boolean(remoteState.backdropOverlayOn);
  const audioDucked = Boolean(remoteState.audioDucked);

  // One-Shot Cue Audio Engine for Event Music Buttons (plays ONCE, 1.6s fade-out on manual stop, auto-reset on end!)
  const cueAudioEngineRef = useRef<OneShotFadeAudioEngine | null>(null);
  const lastAudioSeqRef = useRef<number>(remoteState.audioActionSeq ?? 0);
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  useEffect(() => {
    const engine = new OneShotFadeAudioEngine();
    cueAudioEngineRef.current = engine;
    const unlock = () => setAudioUnlocked(true);
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      engine.dispose();
      cueAudioEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    cueAudioEngineRef.current?.setOnEnded((finishedSlot) => {
      onNotifyCueAudioEnded?.(finishedSlot);
    });
  }, [onNotifyCueAudioEnded]);

  useEffect(() => {
    cueAudioEngineRef.current?.setVolume(bgmDissolveMuted ? 0 : bgmVolume);
  }, [bgmVolume, bgmDissolveMuted]);

  useEffect(() => {
    cueAudioEngineRef.current?.setDucked(audioDucked, 1100);
  }, [audioDucked]);

  useEffect(() => {
    const seq = remoteState.audioActionSeq ?? 0;
    if (seq === lastAudioSeqRef.current) return;
    lastAudioSeqRef.current = seq;
    const engine = cueAudioEngineRef.current;
    if (!engine) return;

    if (remoteState.audioAction === 'FADE_STOP' || !remoteState.activeAudioSlotId) {
      engine.fadeOutAndStop(1600);
      return;
    }

    if (remoteState.audioAction === 'PLAY' && remoteState.activeAudioSlotId) {
      const meta = audioCatalog[remoteState.activeAudioSlotId];
      if (meta?.url) {
        engine
          .playOneShot(
            remoteState.activeAudioSlotId,
            meta.url,
            bgmDissolveMuted ? 0 : bgmVolume,
            audioDucked
          )
          .then((ok) => {
            if (ok) setAudioUnlocked(true);
          });
      }
    }
  }, [
    remoteState.audioActionSeq,
    remoteState.audioAction,
    remoteState.activeAudioSlotId,
    audioCatalog,
    bgmVolume,
    bgmDissolveMuted,
    audioDucked,
  ]);

  // ===========================================================================
  // TALENT SHOW AWARDS & MOTTO POOLS (100% synced with BroadcastControlDesk!)
  // ===========================================================================
  const talentAwards = useMemo(() => computeTalentAwards(talentState), [talentState]);
  const activeTalentTeams = useMemo(
    () => talentState.teams.filter((t) => t.active).sort((a, b) => a.order - b.order),
    [talentState.teams]
  );

  const [sessionAbsentIds, setSessionAbsentIds] = useState<Set<string>>(() => new Set());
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

  const { eligibleMain, eligibleEmpathy } = useMemo(
    () => computeLiveMottoPools(rankedEntries, sessionAbsentIds, awardCutoffCount),
    [rankedEntries, sessionAbsentIds, awardCutoffCount]
  );

  const raceCandidates = useMemo(
    () => eligibleEmpathy.slice(0, Math.max(8, empathyCutoffCount + 3)),
    [eligibleEmpathy, empathyCutoffCount]
  );

  const cueDeck: CueItem[] = useMemo(
    () =>
      buildBroadcastCueDeck({
        yearLabel,
        officialAnswer,
        talentAwards,
        eligibleMain,
        eligibleEmpathy,
        awardCutoffCount,
        empathyCutoffCount,
      }),
    [
      yearLabel,
      officialAnswer,
      talentAwards,
      eligibleMain,
      eligibleEmpathy,
      awardCutoffCount,
      empathyCutoffCount,
    ]
  );

  const safeCueIndex = Math.min(Math.max(0, remoteState.cueIndex), cueDeck.length - 1);
  const currentCue = cueDeck[safeCueIndex];

  const setCueIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.min(Math.max(0, nextIdx), cueDeck.length - 1);
      onUpdateRemoteState({ cueIndex: clamped });
    },
    [cueDeck.length, onUpdateRemoteState]
  );

  const goNextCue = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    setCueIndex(safeCueIndex + 1);
  }, [safeCueIndex, setCueIndex]);

  const goPrevCue = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    setCueIndex(safeCueIndex - 1);
  }, [safeCueIndex, setCueIndex]);

  // Smooth 1.8s Dissolve Factor (1.0 = full volume, 0.0 = completely dissolved silent)
  const dissolveFactorRef = useRef<number>(bgmDissolveMuted ? 0 : 1);
  const [dissolveVisualPct, setDissolveVisualPct] = useState<number>(bgmDissolveMuted ? 0 : 100);
  const sfxVolRef = useRef<number>(bgmDissolveMuted ? 0 : bgmVolume);
  sfxVolRef.current = bgmVolume * dissolveFactorRef.current;

  // Auto-advance from Cue 0 (PRE_OPEN_WAITING) -> Cue 1 (OPENING_WALLPAPER) at 06:00:00 in real AUTO mode!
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
  }, [isLiveAutoSchedule, effectivePhase, currentCue.type, setCueIndex]);

  // QR Code generation (strips ?window=projector so congregants scan the clean member entry link!)
  useEffect(() => {
    let target = joinUrl || window.location.href;
    try {
      const u = new URL(target);
      u.searchParams.delete('window');
      u.searchParams.delete('rehearsal');
      target = u.toString();
    } catch {
      // ignore
    }
    QRCode.toDataURL(target, {
      width: 380,
      margin: 2,
      color: { dark: '#03317b', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [joinUrl]);

  // Fullscreen & Auto-Hide HUD + Mouse Cursor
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
        setHudVisible(!cleanWindowMode);
        setCursorHidden(cleanWindowMode);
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
  }, [cleanWindowMode]);

  useEffect(() => {
    if (!isFullscreen && !cleanWindowMode) {
      setTopEdgeHud(false);
      return;
    }
    let hideTimer = window.setTimeout(() => setCursorHidden(true), 1800);
    const onMove = (e: MouseEvent) => {
      setCursorHidden(false);
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      const interactingWithMenu = activeTag === 'SELECT' || activeTag === 'INPUT';
      if (e.clientY <= 24) {
        setTopEdgeHud(true);
      } else if (e.clientY > 128 && !interactingWithMenu) {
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
  }, [isFullscreen, cleanWindowMode]);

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
      setHudVisible(!cleanWindowMode);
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

    if (!enteredNative && !document.fullscreenElement) {
      setPseudoFullscreen(true);
      setHudVisible(false);
      setFsHintVisible(true);
      window.setTimeout(() => setFsHintVisible(false), 2800);
    }
  }, [pseudoFullscreen, cleanWindowMode]);

  // ===========================================================================
  // CUE: LANTERN WALL (4.5s Arrival Spotlight <-> 3-Row Leftward-Flowing Stream)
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
  const [arrivalProgressMs, setArrivalProgressMs] = useState(0);
  const prevMsgCountRef = useRef<number>(visibleMessages.length);
  const simCursorRef = useRef<number>(0);

  const lanternMarqueeRows = useMemo(() => {
    const pool = visibleMessages.slice(0, 90);
    if (pool.length === 0) return [[], [], []] as ParticipantRecord[][];

    return [0, 1, 2].map((rowIdx) => {
      let row = pool.filter((_, idx) => idx % 3 === rowIdx);
      if (row.length === 0) row = [...pool];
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

  useEffect(() => {
    if (currentCue.type !== 'LANTERN_WALL') {
      setArrivalQueue([]);
      setActiveArrival(null);
      setArrivalProgressMs(0);
      return;
    }

    if (!isSampleMode || isLiveAutoSchedule || cleanWindowMode || visibleMessages.length === 0) {
      return;
    }

    const demoTimer = window.setTimeout(() => {
      simulateIncomingLanterns(Math.min(2, visibleMessages.length));
    }, 950);

    return () => window.clearTimeout(demoTimer);
  }, [
    currentCue.type,
    isSampleMode,
    isLiveAutoSchedule,
    cleanWindowMode,
    visibleMessages.length,
    simulateIncomingLanterns,
  ]);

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
  // TALENT SHOW REVEAL ANIMATION (Category Awards + Grand Prize '거제 플라잉상')
  // ===========================================================================
  const [talentDrawPhase, setTalentDrawPhase] = useState<
    'ROLLING' | 'GRAND_EXPLOSION' | 'REVEALED'
  >('REVEALED');
  const [rollingTeamIdx, setRollingTeamIdx] = useState(0);

  useEffect(() => {
    if (
      currentCue.type !== 'TALENT_CATEGORY_WINNER' &&
      currentCue.type !== 'TALENT_GRAND_WINNER'
    ) {
      return;
    }
    setTalentDrawPhase('ROLLING');
    broadcastSfx.startSlotDrumroll(sfxVolRef.current);
    let ticks = 0;
    let explosionTimeout = 0;

    const interval = window.setInterval(() => {
      ticks++;
      setRollingTeamIdx((prev) => (prev + 1) % Math.max(1, activeTalentTeams.length));
      if (ticks >= 20) {
        window.clearInterval(interval);
        if (currentCue.type === 'TALENT_GRAND_WINNER') {
          setTalentDrawPhase('GRAND_EXPLOSION');
          broadcastSfx.playChampionFireworksAndCheer(sfxVolRef.current);
          explosionTimeout = window.setTimeout(() => {
            setTalentDrawPhase('REVEALED');
          }, 2400);
        } else {
          setTalentDrawPhase('REVEALED');
          broadcastSfx.playWinnerApplause(sfxVolRef.current);
        }
      }
    }, 85);

    return () => {
      window.clearInterval(interval);
      broadcastSfx.stopDrumroll();
      if (explosionTimeout) window.clearTimeout(explosionTimeout);
    };
  }, [currentCue, activeTalentTeams.length]);

  // ===========================================================================
  // MOTTO AWARD REVEAL (Forward Order: 1위 예언자상 -> 2위 -> 3위!)
  // ===========================================================================
  const [drawPhase, setDrawPhase] = useState<'ROLLING' | 'CHAMPION_EXPLOSION' | 'REVEALED'>(
    'REVEALED'
  );
  const [rollingMottoIdx, setRollingMottoIdx] = useState(0);
  // Prevent re-rolling the slot wheel when an absentee shifts up on the SAME cue!
  const lastRolledCueKeyRef = useRef<string>('');

  useEffect(() => {
    if (currentCue.type !== 'AWARD_WINNER') {
      lastRolledCueKeyRef.current = '';
      broadcastSfx.stopDrumroll();
      return;
    }
    const cueKey = `AWARD_WINNER:${currentCue.winnerIdx}`;
    if (lastRolledCueKeyRef.current === cueKey) {
      return;
    }
    lastRolledCueKeyRef.current = cueKey;

    const isProphetFirstSlot = currentCue.winnerIdx === 0;
    setDrawPhase('ROLLING');
    broadcastSfx.startSlotDrumroll(sfxVolRef.current);
    let ticks = 0;
    let explosionTimeout = 0;

    const interval = window.setInterval(() => {
      ticks++;
      setRollingMottoIdx((prev) => (prev + 1) % Math.max(1, rankedEntries.length));
      if (ticks >= 22) {
        window.clearInterval(interval);
        if (isProphetFirstSlot) {
          setDrawPhase('CHAMPION_EXPLOSION');
          broadcastSfx.playChampionFireworksAndCheer(sfxVolRef.current);
          explosionTimeout = window.setTimeout(() => {
            setDrawPhase('REVEALED');
          }, 2300);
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
  }, [currentCue, rankedEntries.length]);

  // ===========================================================================
  // 100% CONGREGATION EMPATHY RACE ('성도 공감 원픽상', 0% -> 100% likes race!)
  // ===========================================================================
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
        const next = Math.min(100, Number((prev + 1.35).toFixed(2)));
        if (next >= 100) {
          window.clearInterval(timer);
          broadcastSfx.playRaceFinish(sfxVolRef.current);
        }
        return next;
      });
    }, 100);

    return () => {
      window.clearInterval(timer);
      broadcastSfx.stopRaceRunning();
    };
  }, [currentCue]);

  const liveRaceStandings = useMemo(() => {
    const progress = countingPct / 100;
    const computed = raceCandidates.map((cand, baseIdx) => {
      const finalLikes = Math.max(1, cand.likes);
      const surgeWave =
        progress === 0
          ? 0
          : progress >= 1
          ? 1
          : Math.min(
              1.08,
              Math.max(
                0.08,
                progress +
                  Math.sin(progress * Math.PI * 3.1 + baseIdx * 1.55) *
                    0.22 *
                    (1 - progress * 0.85)
              )
            );
      const currentLikes = progress >= 1 ? finalLikes : Math.round(finalLikes * surgeWave);
      return {
        ...cand,
        finalLikes,
        currentLikes,
        baseIdx,
      };
    });

    computed.sort((a, b) => b.currentLikes - a.currentLikes || a.baseIdx - b.baseIdx);
    return computed;
  }, [raceCandidates, countingPct]);

  const maxRaceLikes = Math.max(
    1,
    ...liveRaceStandings.map((c) => Math.max(c.currentLikes, c.finalLikes))
  );

  // Clear mid-flight rescue animation if operator changes cues
  useEffect(() => {
    clearRescueTimers();
    setRescueTouchArmed(null);
    setRescueAnim((prev) => (prev.phase === 'IDLE' ? prev : { ...prev, phase: 'IDLE' }));
  }, [safeCueIndex, clearRescueTimers]);

  // ===========================================================================
  // FORWARD SHIFT-UP ABSENTEE RESCUE (1위 예언자상 -> 2위 -> 3위 & 공감상!)
  // ===========================================================================
  const triggerAbsentRescue = useCallback(() => {
    if (rescueAnim.phase === 'EXITING' || rescueAnim.phase === 'PULLING') return;
    setRescueTouchArmed(null);

    if (currentCue.type === 'AWARD_WINNER' && drawPhase === 'REVEALED') {
      const slotIdx = currentCue.winnerIdx;
      const currentWinner = eligibleMain[slotIdx];
      const nextCandidate = eligibleMain[slotIdx + 1];
      if (!currentWinner || !nextCandidate) return;

      clearRescueTimers();
      broadcastSfx.playRaceOvertake(sfxVolRef.current);

      setRescueAnim((prev) => ({
        phase: 'EXITING',
        targetKind: 'MAIN',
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
        // Commit absence so nextCandidate shifts into eligibleMain[slotIdx] AND all subsequent ranks shift forward!
        setSessionAbsentIds((prev) => {
          const next = new Set(prev);
          next.add(currentWinner.participantId);
          return next;
        });
        onMarkAbsent?.(currentWinner.participantId);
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
      const currentWinner = eligibleEmpathy[slotIdx];
      const nextCandidate = eligibleEmpathy[slotIdx + 1];
      if (!currentWinner || !nextCandidate) return;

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
        setSessionAbsentIds((prev) => {
          const next = new Set(prev);
          next.add(currentWinner.participantId);
          return next;
        });
        onMarkAbsent?.(currentWinner.participantId);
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
    currentCue,
    drawPhase,
    eligibleMain,
    eligibleEmpathy,
    onMarkAbsent,
    clearRescueTimers,
  ]);

  const handleResetAllAbsent = useCallback(() => {
    clearRescueTimers();
    setRescueTouchArmed(null);
    setSessionAbsentIds(new Set());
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

  // Listen to Remote Action Commands from BroadcastControlDesk (Monitor 1 -> Monitor 2)!
  const lastActionSeqRef = useRef<number>(remoteState.actionSeq || 0);
  useEffect(() => {
    if (!remoteState.actionSeq || remoteState.actionSeq === lastActionSeqRef.current) return;
    lastActionSeqRef.current = remoteState.actionSeq;

    if (remoteState.actionType === 'RESCUE_ABSENT') {
      triggerAbsentRescue();
    } else if (remoteState.actionType === 'RESET_ABSENT') {
      handleResetAllAbsent();
    } else if (remoteState.actionType === 'SIMULATE_LANTERN') {
      simulateIncomingLanterns(2);
    }
  }, [
    remoteState.actionSeq,
    remoteState.actionType,
    triggerAbsentRescue,
    handleResetAllAbsent,
    simulateIncomingLanterns,
  ]);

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

  const hasAnyAbsentHistory =
    sessionAbsentIds.size > 0 || rankedEntries.some((e) => e.absentOnStage);

  // ===========================================================================
  // BROADCAST 2-TRACK BGM ENGINE + 1.8-SECOND SMOOTH AUDIO DISSOLVE MUTE!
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
      ? '🎵 함께 달려간다'
      : '🎬 시상식 Cinematic';

  const applyLiveBgmVolumes = useCallback(() => {
    const mainAudio = bgmMainRef.current;
    const awardAudio = bgmAwardRef.current;
    if (!mainAudio || !awardAudio) return;

    const effectiveVol = bgmVolume * dissolveFactorRef.current;
    const duck = bgmDuckFactorRef.current;
    const mainTarget = Math.max(0, Math.min(1, effectiveVol * 0.85 * duck));
    const awardBase =
      cueTypeRef.current === 'AWARD_INTRO_VIDEO' || cueTypeRef.current === 'TALENT_INTRO_VIDEO'
        ? 0.95
        : 0.68;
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
  }, [bgmVolume]);

  useEffect(() => {
    const mainAudio = new Audio('./audio/bgm_run_together.mp3');
    mainAudio.loop = true;
    mainAudio.preload = 'auto';
    mainAudio.load();

    const awardAudio = new Audio('./audio/bgm_award_cinematic.mp3');
    awardAudio.loop = true;
    awardAudio.preload = 'auto';
    awardAudio.load();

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

  const ensureActiveTrackPlaying = useCallback(() => {
    const mainAudio = bgmMainRef.current;
    const awardAudio = bgmAwardRef.current;
    if (!mainAudio || !awardAudio) return;

    const trackChanged = prevTrackKindRef.current !== targetTrackKind;
    prevTrackKindRef.current = targetTrackKind;

    if (targetTrackKind === 'RUN_TOGETHER') {
      awardAudio.pause();
      if (trackChanged && currentCue.type === 'GRAND_ENDING') {
        mainAudio.currentTime = 0;
      }
      if (!bgmDissolveMuted && mainAudio.paused) {
        mainAudio.play().catch(() => {});
      }
    } else {
      mainAudio.pause();
      if (trackChanged) {
        awardAudio.currentTime = 0;
      }
      if (!bgmDissolveMuted && awardAudio.paused) {
        awardAudio.play().catch(() => {});
      }
    }
    applyLiveBgmVolumes();
  }, [targetTrackKind, currentCue.type, bgmDissolveMuted, applyLiveBgmVolumes]);

  useEffect(() => {
    ensureActiveTrackPlaying();
  }, [ensureActiveTrackPlaying, bgmVolume]);

  // Smooth 1.8-second Audio Dissolve Engine when bgmDissolveMuted toggles!
  useEffect(() => {
    const targetFactor = bgmDissolveMuted ? 0 : 1;
    if (!bgmDissolveMuted) {
      ensureActiveTrackPlaying();
    }

    let lastTime = performance.now();
    let rafId = 0;
    const DISSOLVE_MS = 1800;

    const step = (now: number) => {
      const dt = Math.min(100, now - lastTime);
      lastTime = now;
      const cur = dissolveFactorRef.current;
      const delta = dt / DISSOLVE_MS;

      if (Math.abs(targetFactor - cur) <= delta) {
        dissolveFactorRef.current = targetFactor;
        setDissolveVisualPct(Math.round(targetFactor * 100));
        applyLiveBgmVolumes();
        if (targetFactor === 0) {
          bgmMainRef.current?.pause();
          bgmAwardRef.current?.pause();
        }
        return;
      }

      dissolveFactorRef.current =
        targetFactor > cur ? Math.min(1, cur + delta) : Math.max(0, cur - delta);
      setDissolveVisualPct(Math.round(dissolveFactorRef.current * 100));
      applyLiveBgmVolumes();
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [bgmDissolveMuted, applyLiveBgmVolumes, ensureActiveTrackPlaying]);

  // Unlock browser autoplay on first interaction
  useEffect(() => {
    const unlock = () => {
      broadcastSfx.unlockAudio();
      if (!bgmDissolveMuted) ensureActiveTrackPlaying();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchend', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [bgmDissolveMuted, ensureActiveTrackPlaying]);

  const toggleDissolveMute = useCallback(() => {
    onUpdateRemoteState({ bgmDissolveMuted: !bgmDissolveMuted });
  }, [bgmDissolveMuted, onUpdateRemoteState]);

  // ===========================================================================
  // GLOBAL KEYBOARD NAVIGATION (← / → / Space / F / H / N / M / R)
  // ===========================================================================
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape' && pseudoFullscreen) {
        e.preventDefault();
        setPseudoFullscreen(false);
        setHudVisible(!cleanWindowMode);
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
        setCueIndex(DEFAULT_LANTERN_WALL_CUE_INDEX);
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
        toggleDissolveMute();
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
        onUpdateRemoteState({ streamPaused: !streamPaused });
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
    setCueIndex,
    toggleFullscreen,
    toggleDissolveMute,
    pseudoFullscreen,
    cleanWindowMode,
    currentCue.type,
    simulateIncomingLanterns,
    streamPaused,
    onUpdateRemoteState,
    triggerAbsentRescue,
    cueDeck.length,
  ]);

  // Fireworks ON for Grand Talent Winner, 1st Place Prophet Winner, Empathy Race 100%, Empathy TOP 1 — ZERO fireworks on GRAND_ENDING!
  const isFireworksActive =
    (currentCue.type === 'TALENT_GRAND_WINNER' &&
      (talentDrawPhase === 'GRAND_EXPLOSION' || talentDrawPhase === 'REVEALED')) ||
    (currentCue.type === 'AWARD_WINNER' &&
      currentCue.winnerIdx === 0 &&
      (drawPhase === 'CHAMPION_EXPLOSION' || drawPhase === 'REVEALED')) ||
    (currentCue.type === 'RACE_LIVE' && countingPct >= 100) ||
    (currentCue.type === 'RACE_SPOTLIGHT' && currentCue.spotIdx === 0);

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

    if (dt < 750 && Math.abs(dx) >= 52 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      if (dx < 0) goNextCue();
      else goPrevCue();
      return;
    }

    if (dt < 350 && Math.abs(dx) < 14 && Math.abs(dy) < 14 && endY <= 48 && !hudVisible) {
      setTopEdgeHud((v) => !v);
    }
  };

  return (
    <div
      ref={stageRef}
      onTouchStart={handleStageTouchStart}
      onTouchEnd={handleStageTouchEnd}
      className={`h-[100dvh] bg-[#010e26] text-white flex flex-col overflow-hidden select-none ${
        pseudoFullscreen ? 'fixed inset-0 z-[100]' : 'relative'
      } ${(isFullscreen || cleanWindowMode) && cursorHidden ? 'cursor-none' : ''}`}
    >
      {/* Fullscreen Fireworks Canvas INSIDE stageRef */}
      <FullscreenFireworksCanvas active={isFireworksActive} />

      {/* 13-Second Talent Show Award Opening Motion Graphic */}
      <TalentAwardIntroGraphic
        active={currentCue.type === 'TALENT_INTRO_VIDEO'}
        teamCount={activeTalentTeams.length}
        onComplete={goNextCue}
      />

      {/* 10-Second Motto Award Opening Motion Graphic */}
      <IntroMotionGraphic
        active={currentCue.type === 'AWARD_INTRO_VIDEO'}
        yearLabel={yearLabel}
        onComplete={goNextCue}
      />

      {isFullscreen && fsHintVisible && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-black/75 border border-white/20 text-xs font-bold text-[#fde9a7] shadow-xl whitespace-nowrap"
        >
          전체화면 송출 중 · 방송실 컨트롤창 연동 · 해제: ESC / F / 상단 마우스 이동
        </div>
      )}

      {/* Operator HUD Bar (Hidden automatically in Fullscreen & Clean Projector Window! Hover top edge or press H) */}
      {(hudVisible || topEdgeHud) && (
        <header className="relative z-50 bg-[#010b1f]/95 backdrop-blur-md border-b border-white/10 px-4 py-2.5">
          <div className="max-w-[96vw] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-black tracking-wider">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                CUE {safeCueIndex + 1} / {cueDeck.length}
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-[#fde9a7]">
                {currentCue.label}
              </span>
              <span className="hidden 2xl:inline-flex items-center gap-1 text-[11px] font-bold text-blue-200 bg-white/8 px-2.5 py-1 rounded-lg border border-white/10">
                <Keyboard className="w-3.5 h-3.5 text-[#fde9a7]" />
                <kbd className="px-1 bg-white/15 rounded">←</kbd>{' '}
                <kbd className="px-1 bg-white/15 rounded">→</kbd> 장면 ·{' '}
                <kbd className="px-1 bg-white/15 rounded">M</kbd> 디졸브음소거 ·{' '}
                <kbd className="px-1 bg-white/15 rounded">R</kbd> 불참당김 ·{' '}
                <kbd className="px-1 bg-white/15 rounded">H</kbd> 바숨김
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Smooth Dissolve Audio Control */}
              <div className="inline-flex items-center gap-1.5 bg-white/8 px-2.5 py-1 rounded-xl border border-white/15">
                <Music className="w-3.5 h-3.5 text-[#fde9a7] shrink-0" aria-hidden="true" />
                <span className="hidden md:inline text-[11px] font-bold text-[#fde9a7] whitespace-nowrap">
                  {activeBgmLabel} ({dissolveVisualPct}%)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    toggleDissolveMute();
                    (document.activeElement as HTMLElement | null)?.blur?.();
                  }}
                  aria-label={bgmDissolveMuted ? '배경음악 디졸브 복귀 (M)' : '배경음악 디졸브 음소거 (M)'}
                  className={`px-2 py-1 rounded-lg cursor-pointer transition text-[11px] font-extrabold inline-flex items-center gap-1 ${
                    bgmDissolveMuted
                      ? 'bg-rose-600/85 text-white'
                      : 'hover:bg-white/15 text-[#fde9a7]'
                  }`}
                >
                  {bgmDissolveMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{bgmDissolveMuted ? '디졸브 음소거됨' : '디졸브 음소거'}</span>
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(bgmVolume * 100)}
                  aria-label="배경음악 볼륨 조절"
                  onChange={(e) => {
                    const next = Number(e.target.value) / 100;
                    onUpdateRemoteState({
                      bgmVolume: next,
                      ...(next > 0 && bgmDissolveMuted ? { bgmDissolveMuted: false } : {}),
                    });
                  }}
                  className="w-16 accent-[#f2c75c] cursor-pointer"
                />
              </div>

              <select
                aria-label="큐 장면 바로 이동"
                value={safeCueIndex}
                onChange={(e) => {
                  setCueIndex(Number(e.target.value));
                  e.currentTarget.blur();
                }}
                className="rounded-lg bg-white/10 border border-[#fde9a7]/35 text-xs font-extrabold text-[#fde9a7] px-2 py-1.5 max-w-[230px]"
              >
                {cueDeck.map((c, idx) => (
                  <option key={idx} value={idx} className="text-slate-900">
                    {idx + 1}. {c.label}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1 bg-white/8 p-0.5 rounded-xl border border-white/15">
                <button
                  type="button"
                  onClick={goPrevCue}
                  disabled={safeCueIndex === 0}
                  aria-label="이전 큐"
                  className="p-1.5 rounded-lg hover:bg-white/15 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNextCue}
                  disabled={safeCueIndex >= cueDeck.length - 1}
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
                {isFullscreen ? '전체화면 종료' : '전체화면 송출 (F)'}
              </button>

              {!isFullscreen && !cleanWindowMode && (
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
      {/* CUE 1: PRE-OPEN WAITING SCREEN (06:00 오픈 카운트다운 대기화면!)         */}
      {/* ===================================================================== */}
      {currentCue.type === 'PRE_OPEN_WAITING' && (
        <section className="flex-1 min-h-0 zion-night-canvas relative flex flex-col px-6 sm:px-12 lg:px-24 xl:px-[30dvh] py-4 sm:py-6 overflow-y-auto overflow-x-hidden no-scrollbar text-center">
          <div className="max-w-4xl 2xl:max-w-[1000px] w-full mx-auto my-auto space-y-3.5 xl:space-y-5 relative z-20">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full brand-gold-badge text-xs sm:text-base font-black tracking-wider">
                <Clock className="w-4 h-4" />
                COMING SOON · 12월 31일 AM 06:00 OPEN
              </span>

              <h1 className="text-[clamp(1.95rem,1.3rem+2.5vw,4.1rem)] font-black tracking-tight leading-[1.24] text-white">
                새벽 6시부터
                <br />
                <span className="text-gold-gradient">『하나 된 마음, 함께 날다』</span>가{'\u00A0'}열립니다
              </h1>

              <p className="text-base sm:text-xl xl:text-2xl text-blue-100/95 font-medium leading-snug">
                청랑이·청순이와 함께 한 해의 감사를 등불로{'\u00A0'}띄우고
                <br />
                <strong className="text-[#fde9a7] font-extrabold">{yearLabel} 신천지{'\u00A0'}표어</strong>의{' '}
                <strong>🔮{'\u00A0'}{MOTTO_PROPHET_TITLE}</strong>에 도전하세요!
              </p>
            </div>

            <div className="w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-[#011536]/75 backdrop-blur-md rounded-[2rem] p-4 sm:p-5 xl:p-6 border border-[#fde9a7]/35 shadow-2xl text-left">
              <div className="lg:col-span-8 space-y-2.5 xl:space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2.5 border-b border-white/12">
                  <span className="text-sm sm:text-base text-blue-200 font-bold">⏰ 참여 시간</span>
                  <strong className="text-base sm:text-xl xl:text-2xl font-black text-[#fde9a7]">
                    12월 31일 오전 06:00 ~ 밤 23:00
                  </strong>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2.5 border-b border-white/12">
                  <span className="text-sm sm:text-base text-blue-200 font-bold">✍️ 작성 및 관람</span>
                  <strong className="text-base sm:text-xl xl:text-2xl font-black text-white">
                    각 항목 단 1회 확정{' '}
                    <span className="text-xs sm:text-sm font-semibold text-blue-200 whitespace-nowrap">
                      (온종일 둘러보기·공감 가능)
                    </span>
                  </strong>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-sm sm:text-base text-blue-200 font-bold">🏆 현장 시상</span>
                  <strong className="text-base sm:text-xl xl:text-2xl font-black text-[#fde9a7]">
                    🔮 {MOTTO_PROPHET_TITLE} · 💓 {MOTTO_EMPATHY_TITLE}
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

            {/* Countdown Timer to 06:00 Open */}
            <div className="flex flex-col items-center gap-1.5">
              <p className="font-jua text-[clamp(1.5rem,1.05rem+1.8vw,2.75rem)] text-gold-gradient whitespace-nowrap drop-shadow-[0_6px_18px_rgba(0,0,0,0.6)]">
                06시 정각에 선택창이 열립니다!{'\u00A0'}✨
              </p>

              <div className="inline-flex items-center gap-2.5 px-6 py-2 rounded-full bg-[#011333]/90 border-2 border-[#fde9a7]/50 shadow-2xl">
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full bg-amber-300 animate-pulse shrink-0"
                />
                <span className="text-sm sm:text-base font-bold text-blue-200 whitespace-nowrap">
                  오픈까지 남은 시간
                </span>
                <time className="text-lg sm:text-2xl xl:text-3xl font-black text-[#fde9a7] tabular-nums tracking-wider whitespace-nowrap">
                  {timers.openCountdownText}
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
      {/* CUE 2: OPENING WALLPAPER + QR + 23:00 DISCOUNT TIMER                  */}
      {/* ===================================================================== */}
      {currentCue.type === 'OPENING_WALLPAPER' && (
        <section className="flex-1 min-h-0 zion-night-canvas relative flex flex-col px-6 sm:px-12 lg:px-20 xl:px-[30dvh] py-5 sm:py-8 overflow-y-auto overflow-x-hidden no-scrollbar">
          <div className="max-w-4xl xl:max-w-[980px] 2xl:max-w-[1060px] mx-auto my-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-9 items-center relative z-20">
            <div className="lg:col-span-7 space-y-5 text-center lg:text-left">
              <span className="inline-flex items-center gap-2 px-5 py-2 rounded-full brand-gold-badge text-sm sm:text-base font-black tracking-wide">
                <Sparkles className="w-4 h-4" />
                신 43년 거제교회 시온의 밤 · 『하나 된 마음, 함께 날다』
              </span>

              <h1 className="text-[clamp(2.1rem,1.35rem+2.4vw,4.1rem)] font-black tracking-tight leading-[1.24]">
                <span className="whitespace-nowrap">하나 된 마음으로</span>
                <br />
                <span className="text-gold-gradient whitespace-nowrap">
                  함께 나는 시온의{'\u00A0'}밤
                </span>
              </h1>

              <p className="text-lg sm:text-xl xl:text-2xl text-blue-100/90 leading-relaxed font-medium max-w-2xl mx-auto lg:mx-0">
                스마트폰으로 화면의 QR코드를{'\u00A0'}스캔해
                <br />
                <strong>올해의 감사 한마디{'\u00A0'}등불</strong>과{' '}
                <strong className="text-[#fde9a7]">{yearLabel} 신천지 예상{'\u00A0'}표어</strong>를{'\u00A0'}남겨주세요!
              </p>

              <div className="inline-flex flex-wrap items-center gap-6 bg-[#011538]/80 backdrop-blur-md border border-[#fde9a7]/35 rounded-3xl px-7 py-4.5 shadow-xl">
                <div>
                  <span className="text-xs sm:text-sm font-bold text-blue-200 block">실시간 참여 성도</span>
                  <strong className="text-2xl sm:text-4xl font-black text-[#fde9a7] whitespace-nowrap">
                    {participants.length}명 참여 중
                  </strong>
                </div>
                <div className="w-px h-11 bg-white/15" />
                <div>
                  <span className="text-xs sm:text-sm font-bold text-blue-200 block">
                    {isDeadlineClosed ? '마감 안내' : '23:00 마감까지 남은 시간'}
                  </span>
                  {isDeadlineClosed ? (
                    <strong className="text-lg sm:text-2xl font-black text-rose-300 inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Lock className="w-5 h-5" /> 작성이 종료되었습니다
                    </strong>
                  ) : (
                    <time className="text-xl sm:text-3xl font-black text-white tabular-nums whitespace-nowrap">
                      {timers.closeCountdownText}
                    </time>
                  )}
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
                  06:00 오픈 ~ 23:00 마감 · 온종일 둘러보기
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
      {/* CUE 3: LIVE LANTERN WALL (본당 기본 송출 화면!)                         */}
      {/* ===================================================================== */}
      {currentCue.type === 'LANTERN_WALL' && (
        <section className="flex-1 min-h-0 zion-night-canvas relative flex flex-col justify-between py-6 sm:py-9 overflow-hidden">
          <div className="relative z-20 text-center space-y-1.5 px-6">
            <div className="inline-flex items-center justify-center gap-3 flex-wrap">
              <span className="text-xs sm:text-sm font-extrabold tracking-[0.16em] text-[#fde9a7] uppercase">
                하나 된 마음, 함께 날다 · 총 {visibleMessages.length}개의 감사 등불 파노라마
              </span>

              <span className="px-3 py-0.5 rounded-full bg-[#011638]/85 border border-[#fde9a7]/35 text-xs font-extrabold text-blue-100">
                {isDeadlineClosed
                  ? '🔒 작성이 종료되었습니다 (23:00 마감)'
                  : `⏰ 마감(23:00)까지 ${timers.closeCountdownText}`}
              </span>

              <button
                type="button"
                onClick={() => {
                  onUpdateRemoteState({ streamPaused: !streamPaused });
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
            <h1 className="font-jua text-3xl sm:text-5xl leading-[1.32] text-white">
              거제교회 한 해를 돌아보며 <span className="text-gold-gradient">한마디!</span>
            </h1>
          </div>

          <div className="relative flex-1 flex flex-col justify-center my-3 w-full overflow-hidden">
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
      {/* TALENT SHOW CATEGORY AWARDS (6개 부문상 순차 발표 -> 전원 수상 비밀 유지!) */}
      {/* ===================================================================== */}
      {currentCue.type === 'TALENT_CATEGORY_WINNER' &&
        talentAwards.categoryAssignments[currentCue.catIdx] && (() => {
          const assign = talentAwards.categoryAssignments[currentCue.catIdx];
          const rollingTeam = activeTalentTeams[rollingTeamIdx] ?? assign.team;

          return (
            <section className="flex-1 min-h-0 zion-night-canvas relative flex flex-col px-6 sm:px-12 lg:px-20 xl:px-[28dvh] py-5 sm:py-8 overflow-y-auto overflow-x-hidden no-scrollbar">
              <div className="max-w-4xl 2xl:max-w-5xl mx-auto my-auto w-full space-y-4 sm:space-y-5 relative z-20 text-center">
                <div className="space-y-1.5">
                  <span className="inline-block px-5 py-1.5 rounded-full brand-gold-badge text-xs sm:text-base font-black tracking-wider">
                    시온의 밤 공연 심사 발표 · {assign.award.criterionLabel} 부문
                  </span>
                  <h1 className="font-jua text-[clamp(2.2rem,1.6rem+2.8vw,4.5rem)] leading-[1.32] drop-shadow">
                    <span className="mr-2">{assign.award.emoji}</span>
                    <span className="text-gold-gradient">{assign.award.title}</span>
                  </h1>
                  <p className="text-sm sm:text-lg text-blue-100/90 font-semibold">
                    {assign.award.description}
                  </p>
                </div>

                <div className="brand-royal-hero rounded-[2.5rem] sm:rounded-[3rem] p-6 sm:p-10 text-center relative overflow-hidden min-h-[280px] sm:min-h-[330px] flex flex-col items-center justify-center">
                  {talentDrawPhase === 'ROLLING' ? (
                    <div className="space-y-5 max-w-2xl w-full mx-auto relative z-20">
                      <span className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-amber-400 text-slate-950 font-black text-lg sm:text-2xl animate-bounce">
                        🥁 심사위원단 집계 발표 중... 주인공은?!
                      </span>
                      <div className="bg-[#011230]/90 border-4 border-[#fde9a7] rounded-[2.5rem] px-8 py-10 shadow-2xl space-y-2">
                        <p className="text-3xl sm:text-5xl font-black text-[#fde9a7]">
                          {rollingTeam.department}
                        </p>
                        <p className="font-jua text-2xl sm:text-3xl text-blue-100">
                          {rollingTeam.teamName}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-5 max-w-3xl w-full mx-auto relative z-20 rescued-winner-pop">
                      <div className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full brand-gold-badge text-lg sm:text-2xl font-black shadow-2xl">
                        🏅 심사위원 부문 최고 평점 {assign.categoryAvg20.toFixed(1)} / 20점 · 적합도 {assign.fitScore100}%!
                      </div>

                      <div className="bg-white text-[#0b1933] rounded-[2.75rem] p-8 sm:p-12 shadow-[0_28px_80px_rgba(0,0,0,0.65)] border-4 border-[#e5b446] space-y-4">
                        <div className="flex items-center justify-center gap-4 flex-wrap">
                          <span className="px-6 py-2 rounded-full bg-[#03317b] text-[#fde9a7] text-2xl sm:text-4xl font-black">
                            {assign.team.department}
                          </span>
                          <strong className="text-3xl sm:text-5xl font-black text-[#0b1933]">
                            {assign.team.teamName}
                          </strong>
                        </div>
                        <p className="font-jua text-2xl sm:text-4xl text-[#03317b] quote-balanced pt-2">
                          “{assign.team.performanceTitle}”
                        </p>
                      </div>
                    </div>
                  )}
                </div>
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
              />
            </section>
          );
        })()}

      {/* ===================================================================== */}
      {/* TALENT SHOW GRAND PRIZE: 🏆 거제 플라잉상 (종합 1위 대망의 하이라이트!)   */}
      {/* ===================================================================== */}
      {currentCue.type === 'TALENT_GRAND_WINNER' && talentAwards.grandWinner && (() => {
        const gw = talentAwards.grandWinner;
        const rollingTeam = activeTalentTeams[rollingTeamIdx] ?? gw.team;

        return (
          <section className="flex-1 min-h-0 zion-night-canvas relative flex flex-col px-6 sm:px-12 lg:px-20 xl:px-[28dvh] py-5 sm:py-8 overflow-y-auto overflow-x-hidden no-scrollbar">
            {talentDrawPhase === 'GRAND_EXPLOSION' && (
              <div className="absolute inset-0 z-30 bg-[#01112e] flex flex-col items-center justify-center text-center p-8 overflow-hidden">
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
                    🏆 2026 ZION NIGHT GRAND CHAMPION 🏆
                  </span>
                  <h2 className="text-5xl sm:text-7xl xl:text-8xl leading-[1.25] font-black text-gold-gradient drop-shadow-[0_10px_40px_rgba(253,233,167,0.65)]">
                    {GRAND_AWARD_TITLE} 탄생!!
                  </h2>
                </div>
                <div className="relative z-20 flex items-center justify-center gap-14 mt-8">
                  <img src={CHEONGRANGI_AWARD_SRC} alt="" className="h-52 sm:h-64 w-auto drop-shadow-2xl" />
                  <img src={CHEONGSUNI_SRC} alt="" className="h-52 sm:h-64 w-auto drop-shadow-2xl" />
                </div>
              </div>
            )}

            <div className="max-w-4xl 2xl:max-w-5xl mx-auto my-auto w-full space-y-4 sm:space-y-5 relative z-20 text-center">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-2 px-6 py-1.5 rounded-full brand-gold-badge text-xs sm:text-lg font-black tracking-wider shadow-xl">
                  <Trophy className="w-5 h-5" />
                  대망의 종합점수 1위 대상 · 3D 스페셜 트로피 수여
                </span>
                <h1 className="font-jua text-[clamp(2.4rem,1.7rem+3vw,4.8rem)] leading-[1.32] drop-shadow">
                  <span className="mr-2">🏆</span>
                  <span className="text-gold-gradient">{GRAND_AWARD_TITLE}</span>
                </h1>
              </div>

              <div className="brand-royal-hero rounded-[2.5rem] sm:rounded-[3rem] p-6 sm:p-10 text-center relative overflow-hidden min-h-[290px] sm:min-h-[340px] flex flex-col items-center justify-center border-2 border-[#f2c75c]">
                {talentDrawPhase === 'ROLLING' ? (
                  <div className="space-y-5 max-w-2xl w-full mx-auto relative z-20">
                    <span className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-amber-400 text-slate-950 font-black text-lg sm:text-2xl animate-bounce">
                      🥁 과연 영광의 ‘{GRAND_AWARD_TITLE}’ 주인공은?!
                    </span>
                    <div className="bg-[#011230]/90 border-4 border-[#fde9a7] rounded-[2.5rem] px-8 py-10 shadow-2xl space-y-2">
                      <p className="text-3xl sm:text-5xl font-black text-[#fde9a7]">
                        {rollingTeam.department}
                      </p>
                      <p className="font-jua text-2xl sm:text-3xl text-blue-100">
                        {rollingTeam.teamName}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5 max-w-3xl w-full mx-auto relative z-20 rescued-winner-pop">
                    <div className="inline-flex items-center gap-2 px-8 py-3 rounded-full brand-gold-badge text-xl sm:text-3xl font-black shadow-2xl">
                      👑 심사위원 종합 1위 · {gw.totalAvg.toFixed(1)} / {gw.maxPossible}점
                      {gw.maxPossible !== 100 ? ` (${gw.score100}점)` : ''}!
                    </div>

                    <div className="bg-white text-[#0b1933] rounded-[2.75rem] p-8 sm:p-12 shadow-[0_28px_80px_rgba(0,0,0,0.65)] border-4 border-[#f2c75c] ring-8 ring-[#fde9a7]/35 space-y-4">
                      <div className="flex items-center justify-center gap-4 flex-wrap">
                        <span className="px-7 py-2.5 rounded-full bg-[#03317b] text-[#fde9a7] text-2xl sm:text-4xl font-black">
                          {gw.team.department}
                        </span>
                        <strong className="text-4xl sm:text-6xl font-black text-[#0b1933]">
                          {gw.team.teamName}
                        </strong>
                      </div>
                      <p className="font-jua text-2xl sm:text-4xl text-[#03317b] quote-balanced pt-2">
                        “{gw.team.performanceTitle}”
                      </p>
                    </div>
                  </div>
                )}
              </div>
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
            />
          </section>
        );
      })()}

      {/* ===================================================================== */}
      {/* MOTTO AWARDS: 🔮 1위 예언자상 -> 2위 -> 3위 정방향 발표 + 불참 당김 구출! */}
      {/* ===================================================================== */}
      {(currentCue.type === 'AWARD_STANDBY' || currentCue.type === 'AWARD_WINNER') && (
        <section className="flex-1 min-h-0 zion-night-canvas relative flex flex-col px-6 sm:px-12 lg:px-20 xl:px-[28dvh] py-5 sm:py-8 overflow-y-auto overflow-x-hidden no-scrollbar">
          {currentCue.type === 'AWARD_WINNER' && drawPhase === 'CHAMPION_EXPLOSION' && (
            <div className="absolute inset-0 z-30 bg-[#01112e] flex flex-col items-center justify-center text-center p-8 overflow-hidden">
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
                  🔮 PROPHET CHAMPION · 1위 {MOTTO_PROPHET_TITLE} 탄생!! 🔮
                </span>
                <h2 className="text-5xl sm:text-7xl xl:text-8xl leading-[1.25] font-black text-gold-gradient drop-shadow-[0_10px_40px_rgba(253,233,167,0.65)]">
                  영광의 {MOTTO_PROPHET_TITLE}!
                </h2>
              </div>
              <div className="relative z-20 flex items-center justify-center gap-14 mt-8">
                <img src={CHEONGRANGI_AWARD_SRC} alt="" className="h-52 sm:h-68 w-auto drop-shadow-2xl" />
                <img src={CHEONGSUNI_SRC} alt="" className="h-52 sm:h-68 w-auto drop-shadow-2xl" />
              </div>
            </div>
          )}

          <div className="max-w-4xl 2xl:max-w-5xl mx-auto my-auto w-full space-y-4 sm:space-y-5 relative z-20">
            <div className="text-center space-y-1.5">
              <span className="inline-block px-5 py-1.5 rounded-full brand-gold-badge text-xs sm:text-base font-black tracking-wider">
                {yearLabel} 신천지 공식 표어
              </span>
              <h1 className="font-jua text-[clamp(2.2rem,1.5rem+2.8vw,4.5rem)] leading-[1.32] text-gold-gradient drop-shadow quote-balanced">
                “{formatKoreanText(officialAnswer)}”
              </h1>
            </div>

            <div className="brand-royal-hero rounded-[2.5rem] sm:rounded-[3rem] p-6 sm:p-10 text-center relative overflow-hidden min-h-[290px] sm:min-h-[340px] flex flex-col items-center justify-center">
              {currentCue.type === 'AWARD_STANDBY' && (
                <div className="space-y-5 max-w-3xl mx-auto relative z-20">
                  <h2 className="text-[clamp(2.1rem,1.4rem+2.8vw,4.3rem)] font-black text-white leading-[1.18]">
                    총 <span className="text-[#fde9a7]">{rankedEntries.length}개</span>의 예상 표어{'\u00A0'}중
                    <br />
                    영광의 <span className="mr-1">🔮</span>
                    <span className="text-gold-gradient">{MOTTO_PROPHET_TITLE}</span>을 발표합니다!
                  </h2>
                  <p className="text-lg sm:text-2xl text-blue-200 font-semibold">
                    1위 {MOTTO_PROPHET_TITLE}부터 정방향으로 발표되며, 현장 불참 시 차순위가 앞으로 승계됩니다!
                  </p>
                </div>
              )}

              {currentCue.type === 'AWARD_WINNER' &&
                drawPhase === 'ROLLING' &&
                rankedEntries[rollingMottoIdx] && (
                  <div className="space-y-6 max-w-3xl w-full mx-auto relative z-20">
                    <span className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-amber-400 text-slate-950 font-black text-lg sm:text-2xl animate-bounce">
                      🥁 두구두구...{' '}
                      {currentCue.winnerIdx === 0
                        ? `1위 🔮 ${MOTTO_PROPHET_TITLE}`
                        : `본상 ${currentCue.winnerIdx + 1}위`}{' '}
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
                (eligibleMain[currentCue.winnerIdx] || rescueAnim.outgoing) && (() => {
                  const slotIdx = currentCue.winnerIdx;
                  const activeWinner = eligibleMain[slotIdx];
                  const isRescuedSlot = Boolean(rescuedSlotKeys[`MAIN:${slotIdx}`]);
                  const isFirst = slotIdx === 0;
                  const medal =
                    slotIdx === 0 ? '🔮' : slotIdx === 1 ? '🥈' : slotIdx === 2 ? '🥉' : '🏅';
                  const slotTitle =
                    slotIdx === 0
                      ? `영광의 1위 · ${MOTTO_PROPHET_TITLE}`
                      : `축하합니다! 본상 ${slotIdx + 1}위`;
                  const isThisSlotAnimating =
                    rescueAnim.targetKind === 'MAIN' && rescueAnim.slotIdx === slotIdx;

                  if (isThisSlotAnimating && rescueAnim.phase === 'PULLING' && rescueAnim.incoming) {
                    return (
                      <div className="space-y-5 max-w-3xl w-full mx-auto relative z-20 py-2">
                        <div className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-amber-400 text-slate-950 font-black text-base sm:text-2xl shadow-2xl animate-bounce">
                          🚨 현장 불참! 청랑이·청순이가 다음 순위 주인공을 앞으로 당겨옵니다!!
                        </div>

                        <div className="relative flex items-center justify-center gap-3 sm:gap-6 pt-2">
                          <div className="flex flex-col items-center shrink-0 mascot-tug-left">
                            <span className="px-3.5 py-1 rounded-2xl bg-white text-[#03317b] font-black text-xs sm:text-sm shadow-lg mb-1.5 whitespace-nowrap">
                              “영차! 영차! 앞순위로 당겨요!!”
                            </span>
                            <img
                              src={CHEONGRANGI_AWARD_SRC}
                              alt=""
                              className="h-28 sm:h-40 w-auto drop-shadow-2xl"
                            />
                          </div>

                          <div className="capsule-peek-shake bg-gradient-to-b from-[#fde9a7] via-[#fff7db] to-white text-[#0b1933] rounded-[2.25rem] px-6 py-7 sm:px-10 sm:py-9 border-4 border-[#f2c75c] shadow-[0_24px_70px_rgba(242,199,92,0.55)] max-w-md w-full space-y-2.5">
                            <span className="inline-block px-4 py-1 rounded-full bg-[#03317b] text-[#fde9a7] text-xs sm:text-sm font-black tracking-wider">
                              🥁 차순위 자동 승계 중...
                            </span>
                            <p className="font-jua text-2xl sm:text-4xl text-[#03317b]">
                              “과연 승계 주인공은?!”
                            </p>
                            <p className="text-base sm:text-xl font-extrabold text-amber-800">
                              힌트 : {rescueAnim.incoming.department} 성도님 ✨
                            </p>
                          </div>

                          <div className="flex flex-col items-center shrink-0 mascot-tug-right">
                            <span className="px-3.5 py-1 rounded-2xl bg-white text-rose-700 font-black text-xs sm:text-sm shadow-lg mb-1.5 whitespace-nowrap">
                              “얼른 나오세요~ 축하드려요!”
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

                  const w =
                    isThisSlotAnimating && rescueAnim.phase === 'EXITING' && rescueAnim.outgoing
                      ? rescueAnim.outgoing
                      : activeWinner;
                  if (!w) return null;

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
                            🐯🎀 청랑·청순 차순위 당김 완료! (이후 순위도 자동으로 한 칸씩 당겨집니다)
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
                          {medal} {slotTitle} · {w.score.total}점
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
                              🏃 현장 불참! 다음 순위 성도님이 앞으로 당겨집니다~💨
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
                      ? '👆 실수 방지 : 한 번 더 터치 시 청랑·청순 차순위 당김!'
                      : '현장 불참 · 청랑·청순 차순위 당김 (R)'}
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

          {!(rescueAnim.targetKind === 'MAIN' && rescueAnim.phase === 'PULLING') && (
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
              />
            </>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 💓 성도 공감 원픽상 STANDBY (100% Congregation Likes!)                 */}
      {/* ===================================================================== */}
      {currentCue.type === 'RACE_STANDBY' && (
        <section className="flex-1 min-h-0 zion-night-canvas relative flex flex-col px-6 sm:px-12 lg:px-20 xl:px-[28dvh] py-6 sm:py-10 text-center overflow-y-auto overflow-x-hidden no-scrollbar">
          <div className="max-w-4xl mx-auto my-auto space-y-5 relative z-20">
            <span className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-rose-600 text-white text-sm sm:text-lg font-black tracking-wider shadow-xl">
              <Heart className="w-5 h-5 fill-current" /> 100% CONGREGATION EMPATHY AWARD
            </span>
            <h1 className="text-[clamp(2.2rem,1.45rem+3vw,4.6rem)] font-black text-white leading-[1.24]">
              성도님들이 직접 뽑아주신
              <br />
              <span className="mr-2">💓</span>
              <span className="text-gold-gradient">{MOTTO_EMPATHY_TITLE}</span>
            </h1>
            <p className="text-xl sm:text-2xl xl:text-3xl text-blue-100/90 font-bold">
              오늘 아침 6시부터 밤 11시까지 가장 많은 공감(❤️)을 받은 표어를 공개합니다!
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
      {/* 💓 성도 공감 원픽상 LIVE EMPATHY RACE (0% -> 100% Likes Count!)        */}
      {/* ===================================================================== */}
      {currentCue.type === 'RACE_LIVE' && (
        <section className="flex-1 min-h-0 bg-gradient-to-b from-[#040d21] via-[#07193d] to-[#040d21] relative flex flex-col p-5 sm:p-8 overflow-y-auto overflow-x-hidden no-scrollbar gap-4">
          <div className="max-w-[92vw] 2xl:max-w-[1560px] mx-auto w-full bg-[#0a1e47]/90 border border-[#f2c75c]/45 rounded-3xl p-5 sm:px-8 flex flex-wrap items-center justify-between gap-4 shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="px-4 py-2 rounded-2xl bg-rose-600 text-white font-black text-sm tracking-wider flex items-center gap-1.5 shadow-lg">
                <Tv className="w-4 h-4" />
                EMPATHY LIVE
              </div>
              <h1 className="text-2xl sm:text-4xl font-black text-white">
                💓 <span className="text-gold-gradient">{MOTTO_EMPATHY_TITLE} 실시간 공감 득표 레이스</span>
              </h1>
            </div>

            <div className="bg-[#041029] px-6 py-2 rounded-2xl border border-[#fde9a7]/40 text-right">
              <span className="text-xs font-bold text-blue-300 block">공감표 집계 진행률</span>
              <strong className="text-2xl sm:text-4xl font-black text-[#fde9a7] tabular-nums">
                {countingPct.toFixed(0)}%
              </strong>
            </div>
          </div>

          <div className="max-w-[92vw] 2xl:max-w-[1560px] mx-auto w-full my-auto py-4 space-y-2.5">
            {liveRaceStandings.map((cand, idx) => {
              const rank = idx + 1;
              const inWinnerZone = rank <= empathyCutoffCount;
              const isConfirmed = countingPct >= 100 && inWinnerZone;
              const widthPct =
                countingPct === 0
                  ? 8
                  : Math.max(12, Math.min(100, (cand.currentLikes / maxRaceLikes) * 100));
              const isCloseBattle =
                countingPct > 10 &&
                countingPct < 100 &&
                idx > 0 &&
                Math.abs(liveRaceStandings[idx - 1].currentLikes - cand.currentLikes) <= 2;

              return (
                <React.Fragment key={cand.participantId}>
                  {idx === empathyCutoffCount && (
                    <div className="flex items-center gap-3 py-1">
                      <div className="flex-1 border-t border-dashed border-amber-400/60" />
                      <span className="text-xs sm:text-sm font-black text-[#fde9a7] px-4 py-0.5 rounded-full bg-[#091e47] border border-[#fde9a7]/40">
                        ▲ {MOTTO_EMPATHY_TITLE} 수상권 (TOP {empathyCutoffCount}) ▲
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
                          ? 'bg-gradient-to-r from-[#03317b] via-rose-700/75 to-[#d89f26]/70'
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
                              ? 'bg-rose-500 text-white'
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
                                <Flame className="w-3.5 h-3.5" /> 공감 접전중!
                              </span>
                            )}
                            {isConfirmed && (
                              <span className="px-3 py-0.5 rounded-full brand-gold-badge text-[11px] font-black">
                                💓 {MOTTO_EMPATHY_TITLE} 확정!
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
                          ❤️ {cand.currentLikes}
                        </strong>
                        <span className="text-xs text-blue-200 block font-bold">성도 공감</span>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* 💓 성도 공감 원픽상 SPOTLIGHT (Forward Order TOP 1 -> 2 -> 3 + 구출!)  */}
      {/* ===================================================================== */}
      {currentCue.type === 'RACE_SPOTLIGHT' &&
        (eligibleEmpathy[currentCue.spotIdx] || rescueAnim.outgoing) && (() => {
          const slotIdx = currentCue.spotIdx;
          const activeEntry = eligibleEmpathy[slotIdx];
          const isRescuedSpot = Boolean(rescuedSlotKeys[`SPOT:${slotIdx}`]);
          const isThisSpotAnimating =
            rescueAnim.targetKind === 'SPOTLIGHT' && rescueAnim.slotIdx === slotIdx;
          const entry =
            isThisSpotAnimating && rescueAnim.phase === 'EXITING' && rescueAnim.outgoing
              ? rescueAnim.outgoing
              : activeEntry;
          if (!entry) return null;

          return (
            <section className="flex-1 min-h-0 zion-night-canvas relative flex flex-col items-center px-6 sm:px-12 lg:px-20 xl:px-[28dvh] py-5 sm:py-8 overflow-y-auto overflow-x-hidden no-scrollbar gap-4">
              <div className="max-w-4xl 2xl:max-w-[1000px] w-full my-auto brand-royal-hero rounded-[2.5rem] sm:rounded-[3rem] p-7 sm:p-11 text-center relative overflow-hidden space-y-5 z-20 min-h-[300px] sm:min-h-[340px] flex flex-col items-center justify-center">
                {isThisSpotAnimating && rescueAnim.phase === 'PULLING' && rescueAnim.incoming ? (
                  <div className="space-y-5 max-w-3xl w-full mx-auto relative z-20 py-2">
                    <div className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-amber-400 text-slate-950 font-black text-base sm:text-2xl shadow-2xl animate-bounce">
                      🚨 현장 불참! 청랑이·청순이가 다음 공감 순위 주인공을 모셔옵니다!!
                    </div>

                    <div className="relative flex items-center justify-center gap-3 sm:gap-6 pt-2">
                      <div className="flex flex-col items-center shrink-0 mascot-tug-left">
                        <span className="px-3.5 py-1 rounded-2xl bg-white text-[#03317b] font-black text-xs sm:text-sm shadow-lg mb-1.5 whitespace-nowrap">
                          “영차! 영차! 다음 공감 주인공 발견!!”
                        </span>
                        <img
                          src={CHEONGRANGI_AWARD_SRC}
                          alt=""
                          className="h-28 sm:h-40 w-auto drop-shadow-2xl"
                        />
                      </div>

                      <div className="capsule-peek-shake bg-gradient-to-b from-[#fde9a7] via-[#fff7db] to-white text-[#0b1933] rounded-[2.25rem] px-6 py-7 sm:px-10 sm:py-9 border-4 border-[#f2c75c] shadow-[0_24px_70px_rgba(242,199,92,0.55)] max-w-md w-full space-y-2.5">
                        <span className="inline-block px-4 py-1 rounded-full bg-[#03317b] text-[#fde9a7] text-xs sm:text-sm font-black tracking-wider">
                          🥁 차순위 공감상 승계 중...
                        </span>
                        <p className="font-jua text-2xl sm:text-4xl text-[#03317b]">
                          “다음 공감 주인공은?!”
                        </p>
                        <p className="text-base sm:text-xl font-extrabold text-amber-800">
                          힌트 : {rescueAnim.incoming.department} 성도님 ✨
                        </p>
                      </div>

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
                          🏃 현장 불참! 다음 공감 순위 성도님께 찬스 이동~💨
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col items-center gap-2">
                      {isRescuedSpot && !(isThisSpotAnimating && rescueAnim.phase === 'EXITING') && (
                        <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg">
                          🐯🎀 청랑·청순 차순위 당김 완료!
                        </span>
                      )}
                      <span className="inline-flex items-center gap-2 px-6 py-2 rounded-full brand-gold-badge text-base sm:text-xl font-black">
                        <Award className="w-5 h-5" /> 💓 {MOTTO_EMPATHY_TITLE} TOP {slotIdx + 1} · ❤️ 공감 {entry.likes}표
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
                      ? '👆 실수 방지 : 한 번 더 터치 시 청랑·청순 차순위 당김!'
                      : '현장 불참 · 청랑·청순 차순위 당김 (R)'}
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
      {/* FINAL CUE: OFFICIAL MOTTO GRAND ENDING SCREEN (폭죽 없음!)              */}
      {/* ===================================================================== */}
      {currentCue.type === 'GRAND_ENDING' && (
        <section className="flex-1 min-h-0 zion-night-canvas relative flex flex-col items-center px-6 sm:px-12 lg:px-20 xl:px-[28dvh] py-6 sm:py-10 overflow-y-auto overflow-x-hidden no-scrollbar text-center">
          <div
            aria-hidden="true"
            className="absolute w-[110vmin] h-[110vmin] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(253,233,167,0.24) 0%, rgba(229,180,70,0.08) 42%, transparent 70%)',
            }}
          />

          <div className="max-w-4xl 2xl:max-w-[1020px] w-full my-auto relative z-20 space-y-5">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full brand-gold-badge text-xs sm:text-lg font-black tracking-[0.18em] shadow-xl">
                <Sparkles className="w-5 h-5" />
                HAPPY NEW YEAR · {yearLabel} 신천지 공식 표어
              </span>
              <p className="text-base sm:text-2xl text-blue-200 font-extrabold tracking-widest">
                신천지예수교 거제교회 · 『하나 된 마음, 함께 날다』
              </p>
            </div>

            <div className="brand-royal-hero rounded-[2.5rem] sm:rounded-[3.25rem] px-7 py-8 sm:px-12 sm:py-11 border-2 border-[#f2c75c] shadow-[0_30px_90px_rgba(0,0,0,0.65),0_0_70px_rgba(242,199,92,0.28)] space-y-4 mx-auto">
              <span className="inline-block text-sm sm:text-xl font-black text-[#fde9a7] tracking-[0.18em]">
                ✦ {yearLabel} 신천지 약속의 표어 ✦
              </span>

              <h1 className="font-jua text-[clamp(2.4rem,1.7rem+3.4vw,5.2rem)] leading-[1.34] text-gold-gradient drop-shadow-[0_8px_30px_rgba(253,233,167,0.45)] quote-balanced">
                “{formatKoreanText(officialAnswer || '사명완수의 해')}”
              </h1>

              <div className="w-28 h-1 mx-auto rounded-full bg-gradient-to-r from-transparent via-[#fde9a7] to-transparent opacity-80" />

              <p className="text-base sm:text-2xl text-blue-100/95 font-semibold leading-relaxed pt-1">
                올 한 해 함께해주신 모든 거제교회 성도님 감사합니다.
                <br />
                새해 신천지 표어 아래 하나 된 마음으로 힘차게 함께 날아오릅시다! ✨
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

      {/* ===================================================================== */}
      {/* GLOBAL SMOOTH FADE BACKDROP COVER OVERLAY (시온의 밤 확정 키비주얼!)     */}
      {/* Any active screen underneath stays untouched while smoothly covered!  */}
      {/* ===================================================================== */}
      <div
        aria-hidden={!backdropOverlayOn}
        className={`fixed inset-0 z-[55] pointer-events-none transition-opacity duration-700 ease-in-out ${
          backdropOverlayOn ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <img
          src="./zion_night_backdrop_1080p.jpg"
          alt="거제교회 시온의 밤 배경화면"
          className="w-full h-full object-cover select-none"
          draggable={false}
        />
      </div>

      {/* One-time subtle audio unlock helper for broadcast PC before show starts */}
      {!audioUnlocked && hudVisible && !isFullscreen && (
        <button
          type="button"
          onClick={() => setAudioUnlocked(true)}
          className="fixed top-16 right-4 z-[65] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/95 hover:bg-emerald-400 text-slate-950 text-xs font-black shadow-xl cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5" />
          스피커 활성화 (1회 클릭)
        </button>
      )}
    </div>
  );
};
