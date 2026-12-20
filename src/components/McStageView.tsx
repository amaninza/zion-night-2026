import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  LogOut,
  Mic,
  Moon,
  Sun,
  Trophy,
  Type,
} from 'lucide-react';
import { EVENT_SHOW_CUE_ITEMS } from '../lib/showCueSheet';
import { MC_CUE_SCRIPTS } from '../lib/mcCueScripts';
import { computeTalentAwards } from '../lib/talentScoring';
import type { TalentState } from '../lib/types';
import { TalentEvaluationReport } from './TalentEvaluationReport';

interface McStageViewProps {
  mcName: string;
  talentState: TalentState;
  completedCueIds?: string[];
  onExitRole: () => void;
}

type McViewMode = 'CARD' | 'LIST' | 'AWARDS';

/**
 * Mobile-First Swipeable MC Cue-Card Teleprompter ('사회자 핸드폰 큐시트')
 * - One-hand swipe (left/right) + big bottom Prev/Next thumb controls
 * - Stage Dark Mode (default ON so phone doesn't glare in dark sanctuary)
 * - Adjustable font size (기본 / 크게 / 특대)
 * - Live broadcast room progress checkmarks + auto-embedded Award Results on Step 12
 */
export const McStageView: React.FC<McStageViewProps> = ({
  mcName,
  talentState,
  completedCueIds = [],
  onExitRole,
}) => {
  const [viewMode, setViewMode] = useState<McViewMode>('CARD');
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [fontScale, setFontScale] = useState<'MD' | 'LG' | 'XL'>('LG');
  const [darkStageMode, setDarkStageMode] = useState<boolean>(true);
  const [mcCheckedIds, setMcCheckedIds] = useState<Record<string, boolean>>({});
  const pillRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const talentAwards = useMemo(() => computeTalentAwards(talentState), [talentState]);
  const broadcastDoneSet = useMemo(() => new Set(completedCueIds), [completedCueIds]);

  const totalSteps = EVENT_SHOW_CUE_ITEMS.length;
  const safeIdx = Math.min(Math.max(0, stepIdx), totalSteps - 1);
  const currentCue = EVENT_SHOW_CUE_ITEMS[safeIdx];
  const nextCue = safeIdx + 1 < totalSteps ? EVENT_SHOW_CUE_ITEMS[safeIdx + 1] : null;
  const scriptLines = MC_CUE_SCRIPTS[currentCue.id] ?? [];
  const isAwardStep = currentCue.id === 'cue-12-talent-award';

  // Auto-scroll active step pill into view
  useEffect(() => {
    const el = pillRefs.current[safeIdx];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [safeIdx]);

  // Keyboard arrow navigation for laptop/iPad use
  useEffect(() => {
    if (viewMode !== 'CARD') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStepIdx((i) => Math.min(totalSteps - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, totalSteps]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      t: performance.now(),
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const dt = performance.now() - start.t;
    if (dt < 700 && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) setStepIdx((i) => Math.min(totalSteps - 1, i + 1));
      else setStepIdx((i) => Math.max(0, i - 1));
    }
  };

  const cycleFontScale = () => {
    setFontScale((prev) => (prev === 'MD' ? 'LG' : prev === 'LG' ? 'XL' : 'MD'));
  };

  const fontLabel = fontScale === 'MD' ? '글씨 기본' : fontScale === 'LG' ? '글씨 크게' : '글씨 특대';
  const scriptTextClass =
    fontScale === 'XL'
      ? 'text-lg sm:text-xl leading-relaxed'
      : fontScale === 'LG'
      ? 'text-base sm:text-lg leading-relaxed'
      : 'text-sm sm:text-base leading-relaxed';

  const mcDisplayBadge =
    !mcName || mcName.trim() === '사회자' ? '사회자 큐시트' : `사회자(${mcName})`;

  const isDone = (cueId: string) => broadcastDoneSet.has(cueId) || Boolean(mcCheckedIds[cueId]);

  const dark = darkStageMode;

  return (
    <div
      className={`min-h-[100dvh] pb-28 transition-colors ${
        dark ? 'bg-[#070e1d] text-slate-100' : 'bg-[#f4f7fc] text-[#0b1933]'
      }`}
    >
      {/* =====================================================================
          SLIM STICKY TOP BAR (One-tap Dark Stage / Font / Mode / Logout)
         ===================================================================== */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md px-3 sm:px-5 py-2.5 ${
          dark
            ? 'bg-[#050b18]/95 border-white/10'
            : 'bg-white/95 border-slate-200 shadow-xs'
        }`}
      >
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full brand-gold-badge text-[11px] font-black shrink-0">
              <Mic className="w-3 h-3" />
              {mcDisplayBadge}
            </span>
            {talentAwards.isEvaluationFinalized && (
              <button
                type="button"
                onClick={() => setViewMode('AWARDS')}
                className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black animate-pulse cursor-pointer shrink-0"
              >
                🏆 결과 도착!
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={cycleFontScale}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer transition ${
                dark
                  ? 'bg-white/10 hover:bg-white/18 text-[#fde9a7]'
                  : 'bg-[#eef4ff] hover:bg-[#dfeaff] text-[#03317b]'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>{fontLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkStageMode((v) => !v)}
              title={dark ? '라이트 모드로 전환' : '무대 암전용 다크 모드로 전환'}
              className={`p-1.5 rounded-xl cursor-pointer transition ${
                dark
                  ? 'bg-amber-400/20 text-[#fde9a7] hover:bg-amber-400/30'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onExitRole}
              title="로그아웃"
              className={`p-1.5 rounded-xl cursor-pointer transition ${
                dark
                  ? 'bg-white/8 hover:bg-rose-600/70 text-slate-300 hover:text-white'
                  : 'bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700'
              }`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3-Tab Mode Switcher: 1장씩 넘기기 / 전체 목록 / 시상 결과 */}
        <div className="max-w-3xl mx-auto mt-2 grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'CARD', label: '📱 1장씩 넘기기' },
              { id: 'LIST', label: '📋 전체 식순' },
              {
                id: 'AWARDS',
                label: talentAwards.isEvaluationFinalized ? '🏆 시상 명단 (OPEN)' : '🏆 시상 명단',
              },
            ] as const
          ).map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`py-2 px-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  active
                    ? 'bg-[#03317b] text-[#fde9a7] shadow'
                    : dark
                    ? 'bg-white/6 text-slate-400 hover:text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-3 sm:px-5 pt-3 space-y-3">
        {/* ===================================================================
            MODE 1: SWIPEABLE 1-BY-1 MOBILE CUE-CARD TELEPROMPTER (DEFAULT!)
           =================================================================== */}
        {viewMode === 'CARD' && (
          <>
            {/* Horizontal Quick-Jump Step Pill Strip (01 ~ 16) */}
            <div className="mwg-tablist py-1">
              {EVENT_SHOW_CUE_ITEMS.map((item, idx) => {
                const active = idx === safeIdx;
                const done = isDone(item.id);
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      pillRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                      active
                        ? 'brand-gold-badge ring-2 ring-[#fde9a7]/60 shadow-md scale-[1.03]'
                        : item.afterWatchNight
                        ? dark
                          ? 'bg-purple-950/70 text-purple-200 border border-purple-400/35'
                          : 'bg-purple-50 text-purple-800 border border-purple-200'
                        : done
                        ? dark
                          ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : dark
                        ? 'bg-white/8 text-slate-300 hover:bg-white/14'
                        : 'bg-white text-slate-600 border border-slate-200'
                    }`}
                  >
                    {done && !active && <Check className="w-3 h-3 stroke-[3]" />}
                    <span className="tabular-nums">{item.orderNo}</span>
                    {item.lightBadge && (
                      <span className="text-[11px]">{item.lightBadge.split(' ')[0]}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Post-Watch-Night Special Banner on Step 16 */}
            {currentCue.afterWatchNight && (
              <div className="rounded-2xl px-3.5 py-2 bg-purple-900/80 border border-purple-400/50 text-purple-100 text-xs font-black text-center">
                🌙 시온의 밤 본행사 종료 → 송구영신예배 후 별도 진행 순서입니다
              </div>
            )}

            {/* Main Swipeable Cue Card */}
            <article
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className={`rounded-3xl border p-4 sm:p-6 space-y-4 shadow-xl transition ${
                dark
                  ? 'bg-[#0f1b36] border-white/12'
                  : 'bg-white border-slate-200'
              }`}
            >
              {/* Card Header: Order + Badges + MC Self-Check */}
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#03317b] text-[#fde9a7] text-xs font-black tabular-nums">
                      STEP {currentCue.orderNo} / {totalSteps}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                        dark ? 'bg-white/10 text-blue-200' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {currentCue.timeHint}
                    </span>
                    {currentCue.lightBadge && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                        {currentCue.lightBadge}
                      </span>
                    )}
                  </div>
                  <h1
                    className={`font-black leading-snug ${
                      fontScale === 'XL'
                        ? 'text-xl sm:text-2xl'
                        : fontScale === 'LG'
                        ? 'text-lg sm:text-xl'
                        : 'text-base sm:text-lg'
                    } ${dark ? 'text-white' : 'text-[#0b1933]'}`}
                  >
                    {currentCue.title}
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setMcCheckedIds((prev) => ({
                      ...prev,
                      [currentCue.id]: !prev[currentCue.id],
                    }))
                  }
                  aria-pressed={isDone(currentCue.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-black shrink-0 inline-flex items-center gap-1 cursor-pointer transition ${
                    isDone(currentCue.id)
                      ? 'bg-emerald-500 text-slate-950'
                      : dark
                      ? 'bg-white/10 text-slate-300 hover:bg-white/20'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>{isDone(currentCue.id) ? '완료' : '체크'}</span>
                </button>
              </div>

              {/* Lighting & Stage Cue Callout */}
              <div
                className={`rounded-2xl px-3.5 py-2.5 border text-xs sm:text-sm font-bold leading-snug ${
                  dark
                    ? 'bg-amber-400/12 border-amber-300/35 text-amber-200'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                💡 {currentCue.stageNotes}
              </div>

              {/* MC Teleprompter Script Lines (성찬 / 민아 / 함께 / 큐) */}
              <div className="space-y-2.5">
                {scriptLines.map((line, i) => {
                  const isCue = line.speaker === '큐';
                  const badgeStyle =
                    line.speaker === '성찬'
                      ? 'bg-sky-500 text-slate-950'
                      : line.speaker === '민아'
                      ? 'bg-rose-400 text-slate-950'
                      : line.speaker === '함께'
                      ? 'brand-gold-badge'
                      : 'bg-slate-600 text-white';

                  return (
                    <div
                      key={i}
                      className={`rounded-2xl px-3.5 py-3 border ${
                        isCue
                          ? dark
                            ? 'bg-[#091226] border-blue-400/25 text-blue-200'
                            : 'bg-blue-50/70 border-blue-200 text-blue-950'
                          : dark
                          ? 'bg-[#152447] border-white/10 text-white'
                          : 'bg-[#f8faff] border-slate-200/90 text-[#0b1933]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-0.5 px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 ${badgeStyle}`}
                        >
                          {line.speaker}
                        </span>
                        <p className={`${scriptTextClass} font-bold break-keep`}>
                          {line.text}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Auto-embed live Talent Awards inside Step 12! */}
              {isAwardStep && (
                <div className="pt-2">
                  <TalentEvaluationReport
                    talentState={talentState}
                    talentAwards={talentAwards}
                    viewerRoleLabel="사회자"
                    largeFont={fontScale !== 'MD'}
                    defaultExpandedWhenFinalized
                  />
                </div>
              )}

              {/* Subtle Next-Step Preview Footer */}
              {nextCue && (
                <button
                  type="button"
                  onClick={() => setStepIdx(safeIdx + 1)}
                  className={`w-full rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                    dark
                      ? 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#f2c75c] block">
                      NEXT · 다음 순서 미리보기
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold truncate block">
                      {nextCue.orderNo}. {nextCue.title}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0 text-[#f2c75c]" />
                </button>
              )}
            </article>

            <p className="text-center text-[11px] font-semibold text-slate-400">
              👈 좌우로 밀거나(스와이프) 아래 버튼으로 식순을 넘길 수 있습니다 👉
            </p>
          </>
        )}

        {/* ===================================================================
            MODE 2: FULL 16-STEP RUNDOWN LIST (Tap any step to jump to Card!)
           =================================================================== */}
        {viewMode === 'LIST' && (
          <section
            className={`rounded-2xl border overflow-hidden divide-y shadow-lg ${
              dark
                ? 'bg-[#0f1b36] border-white/12 divide-white/8'
                : 'bg-white border-slate-200 divide-slate-200'
            }`}
          >
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-black">
                <ListChecks className="w-4 h-4 text-[#f2c75c]" />
                전체 식순 (누르면 해당 카드로 바로 이동)
              </span>
              <span className="text-xs font-bold text-slate-400">01~15 본행사 · 16 송구영신 후</span>
            </div>

            {EVENT_SHOW_CUE_ITEMS.map((item, idx) => {
              const active = idx === safeIdx;
              const done = isDone(item.id);
              return (
                <React.Fragment key={item.id}>
                  {item.afterWatchNight && (
                    <div
                      className={`px-4 py-1.5 text-[11px] font-black ${
                        dark
                          ? 'bg-purple-950/80 text-purple-200 border-t-2 border-purple-400/40'
                          : 'bg-purple-50 text-purple-900 border-t-2 border-purple-200'
                      }`}
                    >
                      🌙 시온의 밤 종료 → 송구영신예배 후 별도 진행
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setStepIdx(idx);
                      setViewMode('CARD');
                    }}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition cursor-pointer ${
                      active
                        ? dark
                          ? 'bg-[#193060]'
                          : 'bg-[#eef4ff]'
                        : done
                        ? 'opacity-60'
                        : dark
                        ? 'hover:bg-white/5'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-black tabular-nums shrink-0 ${
                          done
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#03317b] text-[#fde9a7]'
                        }`}
                      >
                        {item.orderNo}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-black truncate">{item.title}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {item.lightBadge ? `${item.lightBadge} · ` : ''}
                          {item.timeHint}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
                  </button>
                </React.Fragment>
              );
            })}
          </section>
        )}

        {/* ===================================================================
            MODE 3: LIVE TALENT SHOW AWARD RESULTS (부문상 → 거제 플라잉상)
           =================================================================== */}
        {viewMode === 'AWARDS' && (
          <div className="space-y-3">
            <TalentEvaluationReport
              talentState={talentState}
              talentAwards={talentAwards}
              viewerRoleLabel="사회자"
              largeFont={fontScale !== 'MD'}
              defaultExpandedWhenFinalized
            />
          </div>
        )}
      </div>

      {/* =====================================================================
          THUMB-ZONE FIXED BOTTOM BAR (One-Hand Stage Navigation!)
         ===================================================================== */}
      {viewMode === 'CARD' && (
        <nav
          aria-label="사회자 식순 이전/다음 이동"
          className="fixed bottom-0 inset-x-0 z-40 px-3 pb-3 pt-1.5 pointer-events-none"
        >
          <div
            className={`pointer-events-auto max-w-3xl mx-auto rounded-2xl p-2 border shadow-2xl flex items-center gap-2 ${
              dark
                ? 'bg-[#050c1d]/95 backdrop-blur-md border-white/15'
                : 'bg-white/95 backdrop-blur-md border-slate-200'
            }`}
          >
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className={`px-4 py-3 rounded-xl font-black text-sm inline-flex items-center gap-1 disabled:opacity-30 cursor-pointer transition shrink-0 ${
                dark
                  ? 'bg-white/10 hover:bg-white/20 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-[#0b1933]'
              }`}
            >
              <ChevronLeft className="w-5 h-5" />
              <span>이전</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`px-3 py-3 rounded-xl font-extrabold text-xs inline-flex flex-col items-center justify-center cursor-pointer transition shrink-0 ${
                dark ? 'bg-white/6 text-slate-300' : 'bg-slate-50 text-slate-600'
              }`}
            >
              <span className="tabular-nums font-black text-[#f2c75c]">
                {currentCue.orderNo} / {totalSteps}
              </span>
              <span className="text-[10px]">전체목차</span>
            </button>

            <button
              type="button"
              disabled={safeIdx >= totalSteps - 1}
              onClick={() => setStepIdx((i) => Math.min(totalSteps - 1, i + 1))}
              className="flex-1 py-3 px-4 rounded-xl brand-gold-btn disabled:opacity-35 font-black text-sm sm:text-base inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
            >
              <span>{nextCue ? `다음: ${nextCue.orderNo}번` : '마지막 순서'}</span>
              <ChevronRight className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setViewMode('AWARDS')}
              title="장기자랑 시상 명단 보기"
              className={`p-3 rounded-xl cursor-pointer transition shrink-0 ${
                talentAwards.isEvaluationFinalized
                  ? 'bg-emerald-500 text-slate-950'
                  : dark
                  ? 'bg-white/8 text-amber-300'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              <Trophy className="w-5 h-5" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
};
