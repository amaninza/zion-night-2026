import React, { useEffect, useState } from 'react';
import { Award, Sparkles, Trophy } from 'lucide-react';
import { CHEONGRANGI_AWARD_SRC, CHEONGSUNI_SRC } from '../lib/mascots';
import { GRAND_AWARD_TITLE } from '../lib/talentScoring';

interface TalentAwardIntroGraphicProps {
  active: boolean;
  teamCount: number;
  onComplete: () => void;
}

/**
 * 13.0-Second (<15s) 2D Motion Graphic Opening for the Zion Night Talent Show Award Ceremony
 * Includes a glowing 3D-Printed Golden Wing Trophy ('거제 플라잉상') teaser silhouette!
 */
export const TalentAwardIntroGraphic: React.FC<TalentAwardIntroGraphicProps> = ({
  active,
  teamCount,
  onComplete,
}) => {
  const DURATION_MS = 13000;
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!active) {
      setElapsedMs(0);
      return;
    }

    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const diff = now - start;
      if (diff >= DURATION_MS) {
        setElapsedMs(DURATION_MS);
        onComplete();
        return;
      }
      setElapsedMs(diff);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, onComplete]);

  if (!active) return null;

  const sec = elapsedMs / 1000;
  const act = sec < 3.2 ? 1 : sec < 6.5 ? 2 : sec < 10.2 ? 3 : 4;
  const fadingOut = sec >= 12.3;

  return (
    <div
      aria-label="시온의 밤 장기자랑 시상식 13초 오프닝 영상"
      className={`absolute inset-0 z-30 overflow-hidden select-none flex items-center justify-center transition-opacity duration-500 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #0b52bd 0%, #03317b 50%, #010f29 100%)',
      }}
    >
      {/* Sweeping Golden Wing Light Beams */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'repeating-linear-gradient(115deg, rgba(253,233,167,0.16) 0px, rgba(253,233,167,0.16) 2px, transparent 2px, transparent 68px)',
          transform: `translateX(${(sec * 28).toFixed(1)}px)`,
        }}
      />

      <div
        aria-hidden="true"
        className="absolute w-[78vmin] h-[78vmin] rounded-full border-2 border-[#fde9a7]/30"
        style={{
          transform: `scale(${0.72 + (sec % 3.2) * 0.25}) rotate(${sec * 18}deg)`,
        }}
      />

      {/* ACT 1 (0.0s ~ 3.2s): THEME IGNITION — 하나 된 마음, 함께 날다 */}
      {act === 1 && (
        <div className="relative z-20 text-center px-8 space-y-6">
          <div className="inline-flex items-center gap-2 px-6 py-2 rounded-full brand-gold-badge text-sm sm:text-xl font-black tracking-[0.2em]">
            <Sparkles className="w-5 h-5" />
            2026 ZION NIGHT · STAGE PERFORMANCE AWARDS
          </div>
          <h1
            className="text-[clamp(2.2rem,1.5rem+3.2vw,4.8rem)] font-black text-white tracking-tight leading-[1.28]"
            style={{
              transform: `scale(${Math.min(1.06, 0.9 + sec * 0.06)})`,
            }}
          >
            <span className="whitespace-nowrap">빛나는 라이트봉으로 이어진</span>
            <br />
            <span className="text-gold-gradient whitespace-nowrap">
              『하나 된 마음, 함께{'\u00A0'}날다』
            </span>
          </h1>
        </div>
      )}

      {/* ACT 2 (3.2s ~ 6.5s): DEPARTMENT PERFORMANCES CELEBRATION */}
      {act === 2 && (
        <div className="relative z-20 max-w-7xl w-full px-8 sm:px-14 flex flex-col md:flex-row items-center justify-between gap-10">
          <div className="text-center md:text-left space-y-5 flex-1">
            <span className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-sky-400/20 border border-sky-200/45 text-sky-100 text-sm sm:text-lg font-extrabold">
              <Award className="w-5 h-5 text-[#fde9a7]" />
              총 {teamCount}개 부서의 뜨거운 열정과 하모니
            </span>
            <h2 className="text-[clamp(1.9rem,1.25rem+2.5vw,4rem)] font-black text-white leading-[1.28]">
              <span className="whitespace-nowrap">웃음과 눈물, 감동으로{'\u00A0'}수놓은</span>
              <br />
              <span className="text-gold-gradient whitespace-nowrap">
                거제교회 최고의{'\u00A0'}무대들!
              </span>
            </h2>
          </div>

          <div className="shrink-0 relative">
            <div className="absolute inset-0 bg-[#fde9a7]/30 rounded-full blur-3xl scale-110" />
            <img
              src={CHEONGSUNI_SRC}
              alt=""
              className="relative h-60 sm:h-80 w-auto drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
            />
          </div>
        </div>
      )}

      {/* ACT 3 (6.5s ~ 10.2s): 3D-PRINTED '거제 플라잉상' GOLDEN WING TROPHY TEASER! */}
      {act === 3 && (
        <div className="relative z-20 max-w-6xl w-full px-8 text-center space-y-6">
          {/* Glowing 3D Golden Wing Trophy Emblem */}
          <div className="relative inline-flex items-center justify-center mx-auto">
            <div className="absolute inset-0 bg-amber-300/45 rounded-full blur-3xl scale-150 animate-pulse" />
            <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-gradient-to-b from-[#fff6cc] via-[#f5c451] to-[#b88418] p-1.5 shadow-[0_0_80px_rgba(253,233,167,0.75)] flex items-center justify-center">
              <div className="w-full h-full rounded-full bg-[#021945] flex flex-col items-center justify-center border-2 border-[#fde9a7]">
                <Trophy className="w-16 h-16 sm:w-20 sm:h-20 text-[#fde9a7] drop-shadow-[0_0_20px_rgba(253,233,167,0.85)]" />
                <span className="text-[11px] sm:text-xs font-black text-amber-200 tracking-widest mt-1">
                  3D SPECIAL TROPHY
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="inline-block px-6 py-2 rounded-full brand-gold-badge text-base sm:text-xl font-black">
              🏆 GRAND PRIZE · {GRAND_AWARD_TITLE}
            </span>
            <h2 className="text-[clamp(2rem,1.35rem+2.8vw,4.3rem)] font-black text-white leading-[1.28]">
              과연 영광의 <span className="text-gold-gradient">‘{GRAND_AWARD_TITLE}’</span> 트로피는
              <br />
              어느 부서에게 돌아갈까요?!
            </h2>
          </div>
        </div>
      )}

      {/* ACT 4 (10.2s ~ 13.0s): CEREMONY START LOCKUP */}
      {act === 4 && (
        <div className="relative z-20 text-center px-8 space-y-6 max-w-6xl mx-auto">
          <div className="flex items-end justify-center gap-8 sm:gap-14">
            <img
              src={CHEONGRANGI_AWARD_SRC}
              alt=""
              className="h-44 sm:h-60 w-auto drop-shadow-2xl"
            />
            <img
              src={CHEONGSUNI_SRC}
              alt=""
              className="h-44 sm:h-60 w-auto drop-shadow-2xl"
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm sm:text-xl font-black tracking-[0.28em] text-[#fde9a7] uppercase">
              심사위원단 실시간 집계 100% 완료
            </p>
            <h1 className="text-[clamp(2.1rem,1.45rem+3vw,4.6rem)] font-black text-white tracking-tight leading-[1.28]">
              시온의 밤 <span className="text-gold-gradient">공연 시상식을{'\u00A0'}시작합니다!</span>
            </h1>
          </div>
        </div>
      )}

      {/* Bottom Progress Bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/10 z-40">
        <div
          className="h-full bg-gradient-to-r from-[#fde9a7] via-[#f2c75c] to-[#ffffff]"
          style={{ width: `${Math.min(100, (elapsedMs / DURATION_MS) * 100)}%` }}
        />
      </div>
    </div>
  );
};
