import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';

interface IntroMotionGraphicProps {
  active: boolean;
  yearLabel: string;
  onComplete: () => void;
}

/**
 * 10.0-Second 2D Trendy Motion Graphics Award Opening Film
 * Uses key visual backdrop + Cheongrangi & Cheongsuni in every act, and holds Act 4 cleanly until transition.
 */
export const IntroMotionGraphic: React.FC<IntroMotionGraphicProps> = ({
  active,
  yearLabel,
  onComplete,
}) => {
  const DURATION_MS = 10000;
  const [elapsedMs, setElapsedMs] = useState(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const firedCompleteRef = useRef(false);

  useEffect(() => {
    if (!active) {
      setElapsedMs(0);
      firedCompleteRef.current = false;
      return;
    }

    firedCompleteRef.current = false;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const diff = now - start;
      if (diff >= DURATION_MS) {
        setElapsedMs(DURATION_MS);
        if (!firedCompleteRef.current) {
          firedCompleteRef.current = true;
          onCompleteRef.current();
        }
        return;
      }
      setElapsedMs(diff);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active]);

  if (!active) return null;

  const sec = elapsedMs / 1000;
  const act = sec < 2.5 ? 1 : sec < 5.2 ? 2 : sec < 7.8 ? 3 : 4;

  return (
    <div
      aria-label="시온의 밤 시상식 10초 오프닝 모션그래픽"
      className="absolute inset-0 z-30 overflow-hidden select-none flex items-center justify-center"
      style={{
        background:
          'radial-gradient(circle at 50% 45%, #0848a8 0%, #03317b 48%, #01112b 100%)',
      }}
    >
      {/* Subtle Key Visual Backdrop Layer */}
      <img
        src="./zion_night_backdrop_1080p.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-22 mix-blend-screen scale-105"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#01112b]/75 via-[#021945]/55 to-[#010e26]/85"
      />

      {/* Kinetic 2D Vector Grid */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(253,233,167,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(253,233,167,0.18) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          transform: `translateY(${(sec * -24).toFixed(1)}px)`,
        }}
      />

      {/* Rotating & Expanding 2D Geometric Gold Rings */}
      <div
        aria-hidden="true"
        className="absolute w-[70vmin] h-[70vmin] rounded-full border-2 border-[#fde9a7]/30"
        style={{
          transform: `scale(${0.68 + (sec % 2.5) * 0.36}) rotate(${sec * 22}deg)`,
        }}
      />
      <div
        aria-hidden="true"
        className="absolute w-[96vmin] h-[96vmin] rounded-full border-2 border-dashed border-[#f2c75c]/30"
        style={{
          transform: `rotate(${-sec * 16}deg)`,
        }}
      />

      {/* Diagonal Sweeping Gold Accent Bars */}
      <div
        aria-hidden="true"
        className="absolute -left-1/4 top-1/4 w-[150%] h-2 bg-gradient-to-r from-transparent via-[#fde9a7]/35 to-transparent -rotate-12"
        style={{
          transform: `translateX(${((sec % 2.5) - 1.25) * 45}%) rotate(-12deg)`,
        }}
      />

      {/* ACT 1 (0.0s ~ 2.5s): AWARD CEREMONY IGNITION + Both Mascots */}
      {act === 1 && (
        <>
          <div className="relative z-20 text-center px-8 space-y-5 max-w-5xl mx-auto">
            <div className="inline-flex items-center gap-2 px-6 py-2 rounded-full brand-gold-badge text-sm sm:text-xl font-black tracking-[0.22em] shadow-xl">
              <Sparkles className="w-5 h-5" />
              2026 ZION NIGHT · SPECIAL CEREMONY
            </div>
            <h1
              className="text-[clamp(2.1rem,1.45rem+3vw,4.6rem)] font-black text-white tracking-tight leading-[1.28]"
              style={{
                transform: `scale(${Math.min(1.05, 0.9 + sec * 0.06)})`,
              }}
            >
              <span className="whitespace-nowrap">별빛처럼 빛났던 한{'\u00A0'}해,</span>
              <br />
              <span className="text-gold-gradient whitespace-nowrap">
                영광의 순간이{'\u00A0'}시작됩니다
              </span>
            </h1>
          </div>
          <img
            src={CHEONGRANGI_AWARD_SRC}
            alt=""
            aria-hidden="true"
            className="hidden md:block pointer-events-none absolute -bottom-4 left-6 h-[32dvh] max-h-[340px] w-auto opacity-90 drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt=""
            aria-hidden="true"
            className="hidden md:block pointer-events-none absolute -bottom-4 right-6 h-[32dvh] max-h-[340px] w-auto opacity-90 drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] z-10 mascot-bob"
            style={{ animationDelay: '0.8s' }}
          />
        </>
      )}

      {/* ACT 2 (2.5s ~ 5.2s): THOUSAND HEARTS & CHEONGSUNI */}
      {act === 2 && (
        <div className="relative z-20 max-w-7xl w-full px-8 sm:px-14 flex flex-col md:flex-row items-center justify-between gap-10">
          <div className="text-center md:text-left space-y-5 flex-1 min-w-0">
            <span className="inline-block px-5 py-1.5 rounded-full bg-pink-400/25 border border-pink-300/50 text-pink-100 text-sm sm:text-lg font-extrabold tracking-wider">
              OUR HEARTS · 거제교회 성도들의 고백
            </span>
            <h2 className="text-[clamp(1.85rem,1.2rem+2.35vw,3.8rem)] font-black text-white leading-[1.28]">
              <span className="whitespace-nowrap">하나로 모인 감사의{'\u00A0'}등불,</span>
              <br />
              <span className="whitespace-nowrap">
                <span className="text-gold-gradient">새해의 소망</span>을{'\u00A0'}밝히다
              </span>
            </h2>
          </div>

          <div
            className="shrink-0 relative"
            style={{
              transform: `translateY(${Math.max(0, (3.3 - sec) * 48)}px) scale(1.06)`,
            }}
          >
            <div className="absolute inset-0 bg-[#fde9a7]/30 rounded-full blur-3xl scale-110" />
            <img
              src={CHEONGSUNI_SRC}
              alt=""
              className="relative h-64 sm:h-80 xl:h-96 w-auto drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
            />
          </div>
        </div>
      )}

      {/* ACT 3 (5.2s ~ 7.8s): TROPHY CHEONGRANGI & MOTTO CHALLENGE */}
      {act === 3 && (
        <div className="relative z-20 max-w-7xl w-full px-8 sm:px-14 flex flex-col-reverse md:flex-row items-center justify-between gap-10">
          <div
            className="shrink-0 relative"
            style={{
              transform: `translateY(${Math.max(0, (6.0 - sec) * 48)}px) scale(1.06)`,
            }}
          >
            <div className="absolute inset-0 bg-[#f2c75c]/32 rounded-full blur-3xl scale-110" />
            <img
              src={CHEONGRANGI_AWARD_SRC}
              alt=""
              className="relative h-64 sm:h-80 xl:h-96 w-auto drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
            />
          </div>

          <div className="text-center md:text-right space-y-5 flex-1 min-w-0">
            <span className="inline-block px-5 py-1.5 rounded-full brand-gold-badge text-sm sm:text-lg font-black">
              GRAND AWARD · {yearLabel} 신천지 표어를{'\u00A0'}맞춰라!
            </span>
            <h2 className="text-[clamp(1.85rem,1.2rem+2.35vw,3.8rem)] font-black text-white leading-[1.28]">
              <span className="whitespace-nowrap">수백 개의 상상{'\u00A0'}너머,</span>
              <br />
              <span className="whitespace-nowrap">
                <span className="text-gold-gradient">최고의 주인공</span>은{'\u00A0'}누구일까요?
              </span>
            </h2>
          </div>
        </div>
      )}

      {/* ACT 4 (7.8s ~ 10.0s, holds cleanly until cue advances): GRAND CEREMONY LOCKUP */}
      {act === 4 && (
        <div className="relative z-20 text-center px-8 space-y-5 max-w-6xl mx-auto">
          <div className="flex items-end justify-center gap-8 sm:gap-14">
            <img
              src={CHEONGRANGI_AWARD_SRC}
              alt=""
              className="h-44 sm:h-64 w-auto drop-shadow-2xl"
            />
            <img
              src={CHEONGSUNI_SRC}
              alt=""
              className="h-44 sm:h-64 w-auto drop-shadow-2xl"
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm sm:text-xl font-black tracking-[0.32em] text-[#fde9a7] uppercase">
              {yearLabel} MOTTO AWARD CEREMONY
            </p>
            <h1 className="text-[clamp(2.1rem,1.45rem+3vw,4.6rem)] font-black text-white tracking-tight leading-[1.28] whitespace-nowrap">
              시온의 밤 <span className="text-gold-gradient">시상식을{'\u00A0'}시작합니다!</span>
            </h1>
          </div>
        </div>
      )}

      {/* Subtle Bottom Progress Line */}
      <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/10 z-40">
        <div
          className="h-full bg-gradient-to-r from-[#fde9a7] via-[#f2c75c] to-[#ffffff]"
          style={{ width: `${Math.min(100, (elapsedMs / DURATION_MS) * 100)}%` }}
        />
      </div>
    </div>
  );
};
