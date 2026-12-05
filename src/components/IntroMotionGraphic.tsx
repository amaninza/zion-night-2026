import React, { useEffect, useState } from 'react';
import { SkipForward, Sparkles } from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';

interface IntroMotionGraphicProps {
  open: boolean;
  onComplete: () => void;
}

/**
 * 10.0-Second 2D Trendy Motion Graphics Intro Film
 * 4 Choreographed Acts in Brand Royal Cobalt (#03317B) & Champagne Gold (#F2C75C):
 * - Act 1 (0.0s ~ 2.4s): Starlight Shooting Streak + Geometric 2D Pulse Rings + "2026 · 신 43년"
 * - Act 2 (2.4s ~ 5.2s): Floating 2D Sky Lanterns + Cheongsuni Kinetic Slide + "한 해의 감사를 밤하늘 등불로"
 * - Act 3 (5.2s ~ 7.8s): Royal Diagonal Wipe + Trophy Cheongrangi Pop + "다가오는 새해 표어를 맞춰라!"
 * - Act 4 (7.8s ~ 10.0s): Grand Gala Lockup ("신 43년 거제교회 시온의 밤") + Smooth Curtain Exit
 */
export const IntroMotionGraphic: React.FC<IntroMotionGraphicProps> = ({ open, onComplete }) => {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!open) {
      setElapsedMs(0);
      return;
    }

    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const diff = now - start;
      if (diff >= 10000) {
        setElapsedMs(10000);
        onComplete();
        return;
      }
      setElapsedMs(diff);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, onComplete]);

  if (!open) return null;

  const sec = elapsedMs / 1000;
  const act = sec < 2.4 ? 1 : sec < 5.2 ? 2 : sec < 7.8 ? 3 : 4;
  const fadingOut = sec >= 9.35;

  return (
    <div
      role="dialog"
      aria-label="신 43년 거제교회 시온의 밤 오프닝 모션그래픽"
      className={`fixed inset-0 z-[100] overflow-hidden select-none flex items-center justify-center transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 45%, #07439e 0%, #03317b 48%, #011333 100%)',
      }}
    >
      {/* Subtle 2D Motion Grid & Kinetic Background Circles */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(253,233,167,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(253,233,167,0.16) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          transform: `translateY(${(sec * -18).toFixed(1)}px)`,
        }}
      />

      {/* Expanding 2D Concentric Gold Vector Rings */}
      <div
        aria-hidden="true"
        className="absolute w-[68vmin] h-[68vmin] rounded-full border-2 border-[#fde9a7]/25 transition-transform duration-700"
        style={{
          transform: `scale(${0.65 + (sec % 2.6) * 0.35}) rotate(${sec * 18}deg)`,
        }}
      />
      <div
        aria-hidden="true"
        className="absolute w-[92vmin] h-[92vmin] rounded-full border border-dashed border-[#f2c75c]/30"
        style={{
          transform: `rotate(${-sec * 14}deg)`,
        }}
      />

      {/* Skip Button (Top Right) */}
      <button
        type="button"
        onClick={onComplete}
        className="absolute top-5 right-5 z-50 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/12 hover:bg-white/24 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-extrabold cursor-pointer transition"
      >
        <span>건너뛰기</span>
        <SkipForward className="w-4 h-4 text-[#fde9a7]" />
      </button>

      {/* =================================================================== */}
      {/* ACT 1 (0.0s ~ 2.4s): KINETIC STARLIGHT IGNITION                     */}
      {/* =================================================================== */}
      {act === 1 && (
        <div className="relative z-20 text-center px-6 space-y-4 animate-[fadeIn_0.35s_ease-out]">
          <div className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full brand-gold-badge text-xs sm:text-sm font-black tracking-[0.22em]">
            <Sparkles className="w-4 h-4" />
            2026 · SHINCHEONJI YEAR 43
          </div>
          <h1
            className="text-4xl sm:text-7xl font-black text-white tracking-tight leading-tight"
            style={{
              transform: `scale(${Math.min(1.04, 0.88 + sec * 0.08)})`,
            }}
          >
            함께 달려온
            <br />
            <span className="text-gold-gradient">은혜와 감사의 일 년</span>
          </h1>
          <div className="flex items-center justify-center gap-3 pt-2">
            <span className="w-12 h-1 rounded-full bg-[#f2c75c]" />
            <span className="text-sm sm:text-lg font-extrabold text-blue-100 tracking-widest">
              GEOJE CHURCH
            </span>
            <span className="w-12 h-1 rounded-full bg-[#f2c75c]" />
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* ACT 2 (2.4s ~ 5.2s): RISING LANTERNS & 2D CHEONGSUNI                */}
      {/* =================================================================== */}
      {act === 2 && (
        <div className="relative z-20 max-w-5xl w-full px-6 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="text-center md:text-left space-y-4 flex-1">
            <span className="inline-block px-4 py-1 rounded-full bg-pink-400/25 border border-pink-300/50 text-pink-100 text-xs sm:text-sm font-extrabold">
              STORY 01 · MESSAGE LANTERNS
            </span>
            <h2 className="text-3xl sm:text-6xl font-black text-white leading-[1.15]">
              성도님들의 따뜻한 한마디가
              <br />
              <span className="text-gold-gradient">밤하늘의 등불</span>로 피어납니다
            </h2>
            <div className="flex flex-wrap justify-center md:justify-start gap-2.5 pt-2">
              {['“올 한 해 함께여서 행복했습니다!”', '“서로 기도해주셔서 감사합니다”'].map(
                (sample, idx) => (
                  <span
                    key={idx}
                    className="px-4 py-2 rounded-2xl bg-[#fff7df] text-[#26190b] font-gaegu font-bold text-lg sm:text-xl shadow-xl border border-[#f5c767]"
                  >
                    {sample}
                  </span>
                )
              )}
            </div>
          </div>

          <div
            className="shrink-0 relative"
            style={{
              transform: `translateY(${Math.max(0, (3.2 - sec) * 40)}px) scale(1.04)`,
            }}
          >
            <div className="absolute inset-0 bg-[#fde9a7]/25 rounded-full blur-3xl scale-110" />
            <img
              src={CHEONGSUNI_SRC}
              alt="풍등을 든 청순이"
              className="relative h-52 sm:h-72 w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.55)]"
            />
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* ACT 3 (5.2s ~ 7.8s): TROPHY CHEONGRANGI & NEW YEAR MOTTO            */}
      {/* =================================================================== */}
      {act === 3 && (
        <div className="relative z-20 max-w-5xl w-full px-6 flex flex-col-reverse md:flex-row items-center justify-between gap-8">
          <div
            className="shrink-0 relative"
            style={{
              transform: `translateY(${Math.max(0, (6.0 - sec) * 40)}px) scale(1.05)`,
            }}
          >
            <div className="absolute inset-0 bg-[#f2c75c]/28 rounded-full blur-3xl scale-110" />
            <img
              src={CHEONGRANGI_AWARD_SRC}
              alt="트로피를 든 청랑이"
              className="relative h-52 sm:h-72 w-auto drop-shadow-[0_18px_36px_rgba(0,0,0,0.55)]"
            />
          </div>

          <div className="text-center md:text-right space-y-4 flex-1">
            <span className="inline-block px-4 py-1 rounded-full brand-gold-badge text-xs sm:text-sm font-black">
              STORY 02 · NEW YEAR MOTTO QUIZ
            </span>
            <h2 className="text-3xl sm:text-6xl font-black text-white leading-[1.15]">
              다가오는 새해,
              <br />
              <span className="text-gold-gradient">약속의 표어</span>를 맞춰라!
            </h2>
            <p className="text-sm sm:text-xl text-blue-100/90 font-bold">
              핵심 단어 · 배열 순서 · 조사 · 띄어쓰기 100점 정밀 채점 & 현장 시상
            </p>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* ACT 4 (7.8s ~ 10.0s): GRAND FINALE GALA LOCKUP                      */}
      {/* =================================================================== */}
      {act === 4 && (
        <div className="relative z-20 text-center px-6 space-y-5 max-w-4xl mx-auto">
          <div className="flex items-end justify-center gap-4 sm:gap-8">
            <img
              src={CHEONGRANGI_SRC}
              alt=""
              className="h-32 sm:h-48 w-auto drop-shadow-2xl"
            />
            <img
              src={CHEONGSUNI_SRC}
              alt=""
              className="h-32 sm:h-48 w-auto drop-shadow-2xl"
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs sm:text-base font-black tracking-[0.28em] text-[#fde9a7] uppercase">
              WELCOME TO 2026 ZION NIGHT
            </p>
            <h1 className="text-4xl sm:text-7xl font-black text-white tracking-tight">
              신 43년 거제교회 <span className="text-gold-gradient">시온의 밤</span>
            </h1>
          </div>
        </div>
      )}

      {/* Bottom 10-Second Motion Timeline Bar */}
      <div className="absolute bottom-6 left-6 right-6 max-w-xl mx-auto z-40 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-extrabold text-blue-200/80 px-1">
          <span>OPENING MOTION GRAPHIC</span>
          <span className="tabular-nums">{sec.toFixed(1)}s / 10.0s</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#fde9a7] via-[#f2c75c] to-[#ffffff]"
            style={{ width: `${Math.min(100, (elapsedMs / 10000) * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
};
