import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns2,
  ListChecks,
  LogOut,
  Mic,
  Moon,
  Smartphone,
  Sun,
  Trophy,
  Type,
} from 'lucide-react';
import { EVENT_SHOW_CUE_ITEMS } from '../lib/showCueSheet';
import { MC_CUE_SCRIPTS, MC_CUE_SHORT_LABELS, type McScriptLine } from '../lib/mcCueScripts';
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
type SpeakerFocus = 'ALL' | '성찬' | '민아';

/**
 * Stage-Ready Mobile MC Teleprompter ('사회자 핸드폰 큐시트')
 * - Auto-switches into 2-Column Landscape Teleprompter when phone is rotated sideways:
 *   Left compact 16-step sidebar + Right wide 주거니받거니 dialogue script pane!
 * - Portrait mode keeps 1-hand swipeable cue cards + bottom thumb navigation
 * - MC Convenience Features:
 *   1) Role Spotlight Filter (전체 / 성찬 강조 / 민아 강조)
 *   2) Tap any line to lock a golden "현재 읽는 줄" bookmark so eyes snap back instantly
 *   3) Stage Dark Mode (default ON), 3 font scales, live broadcast checkmarks, embedded Step 12 awards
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
  const [speakerFocus, setSpeakerFocus] = useState<SpeakerFocus>('ALL');
  const [activeLineMap, setActiveLineMap] = useState<Record<string, number>>({});
  const [stageCueExpanded, setStageCueExpanded] = useState<boolean>(false);
  const [mcCheckedIds, setMcCheckedIds] = useState<Record<string, boolean>>({});
  const [isAutoLandscape, setIsAutoLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight && window.innerWidth >= 560 : false
  );
  const [layoutOverride, setLayoutOverride] = useState<'AUTO' | 'SPLIT' | 'STACK'>('AUTO');

  const pillRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sideItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const scriptScrollRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const talentAwards = useMemo(() => computeTalentAwards(talentState), [talentState]);
  const broadcastDoneSet = useMemo(() => new Set(completedCueIds), [completedCueIds]);

  const totalSteps = EVENT_SHOW_CUE_ITEMS.length;
  const safeIdx = Math.min(Math.max(0, stepIdx), totalSteps - 1);
  const currentCue = EVENT_SHOW_CUE_ITEMS[safeIdx];
  const nextCue = safeIdx + 1 < totalSteps ? EVENT_SHOW_CUE_ITEMS[safeIdx + 1] : null;
  const scriptLines = MC_CUE_SCRIPTS[currentCue.id] ?? [];
  const isAwardStep = currentCue.id === 'cue-12-talent-award';
  const activeLineIdx = activeLineMap[currentCue.id] ?? -1;

  const isLandscapeSplit =
    layoutOverride === 'SPLIT' || (layoutOverride === 'AUTO' && isAutoLandscape);

  // Keep phone screen awake on stage (Screen Wake Lock API when supported)
  useEffect(() => {
    let wakeLock: { release?: () => Promise<void> } | null = null;
    const acquire = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
        };
        if (nav.wakeLock && document.visibilityState === 'visible') {
          wakeLock = await nav.wakeLock.request('screen');
        }
      } catch {
        // Ignore on browsers that restrict wakeLock
      }
    };
    void acquire();
    const onVis = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      void wakeLock?.release?.().catch(() => {});
    };
  }, []);

  // Detect phone rotation (portrait <-> landscape)
  useEffect(() => {
    const check = () => {
      setIsAutoLandscape(window.innerWidth > window.innerHeight && window.innerWidth >= 560);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  // Auto-scroll active step into view (portrait pill OR landscape sidebar row) & reset script scroll
  useEffect(() => {
    if (isLandscapeSplit) {
      const sideEl = sideItemRefs.current[safeIdx];
      if (sideEl && typeof sideEl.scrollIntoView === 'function') {
        sideEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      if (scriptScrollRef.current) {
        scriptScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      const el = pillRefs.current[safeIdx];
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [safeIdx, isLandscapeSplit]);

  // Keyboard arrow navigation for laptop/iPad/Bluetooth clicker use
  useEffect(() => {
    if (viewMode !== 'CARD' && !isLandscapeSplit) return;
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
  }, [viewMode, isLandscapeSplit, totalSteps]);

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
    if (dt < 700 && Math.abs(dx) >= 52 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      if (dx < 0) setStepIdx((i) => Math.min(totalSteps - 1, i + 1));
      else setStepIdx((i) => Math.max(0, i - 1));
    }
  };

  const cycleFontScale = () => {
    setFontScale((prev) => (prev === 'MD' ? 'LG' : prev === 'LG' ? 'XL' : 'MD'));
  };

  const toggleSplitLayout = () => {
    setLayoutOverride((prev) => {
      if (prev === 'AUTO') return isAutoLandscape ? 'STACK' : 'SPLIT';
      return prev === 'SPLIT' ? 'STACK' : 'SPLIT';
    });
  };

  const fontLabel = fontScale === 'MD' ? '보통' : fontScale === 'LG' ? '크게' : '특대';
  const scriptTextClass =
    fontScale === 'XL'
      ? 'text-[19px] sm:text-[21px] leading-[1.6]'
      : fontScale === 'LG'
      ? 'text-[16px] sm:text-[18px] leading-[1.6]'
      : 'text-[14px] sm:text-[15px] leading-[1.55]';

  const mcDisplayBadge =
    !mcName || mcName.trim() === '사회자' ? '사회자' : `MC ${mcName}`;

  const isDone = (cueId: string) => broadcastDoneSet.has(cueId) || Boolean(mcCheckedIds[cueId]);

  const dark = darkStageMode;

  const handleToggleLineBookmark = (cueId: string, lineIdx: number) => {
    setActiveLineMap((prev) => ({
      ...prev,
      [cueId]: prev[cueId] === lineIdx ? -1 : lineIdx,
    }));
  };

  // Shared Back-and-Forth Dialogue Renderer ('주거니받거니' 대본 카드)
  const renderScriptLines = (lines: McScriptLine[], compactLandscape: boolean) => (
    <div className={compactLandscape ? 'space-y-2' : 'space-y-2.5'}>
      {lines.map((line, i) => {
        const isCue = line.speaker === '큐';
        const isTogether = line.speaker === '함께';
        const isSeongchan = line.speaker === '성찬';
        const isMina = line.speaker === '민아';
        const isBookmarked = activeLineIdx === i;

        // Role spotlight dimming: dim the OTHER MC's spoken line gently so your own lines pop!
        const isDimmedByRole =
          !isCue &&
          !isTogether &&
          ((speakerFocus === '성찬' && isMina) || (speakerFocus === '민아' && isSeongchan));

        const isHighlightedByRole =
          !isCue &&
          ((speakerFocus === '성찬' && isSeongchan) ||
            (speakerFocus === '민아' && isMina) ||
            (speakerFocus !== 'ALL' && isTogether));

        const badgeStyle = isSeongchan
          ? 'bg-sky-400 text-slate-950'
          : isMina
          ? 'bg-rose-400 text-slate-950'
          : isTogether
          ? 'brand-gold-badge'
          : 'bg-slate-600 text-white';

        const cardTone = isCue
          ? dark
            ? 'bg-[#091326] border-blue-400/25 text-blue-200'
            : 'bg-blue-50/80 border-blue-200 text-blue-950'
          : isTogether
          ? dark
            ? 'bg-amber-400/14 border-[#f2c75c]/65 text-[#fff6d6]'
            : 'bg-amber-50 border-amber-300 text-[#0b1933]'
          : isSeongchan
          ? dark
            ? 'bg-[#102242] border-sky-400/35 border-l-4 border-l-sky-400 text-white'
            : 'bg-[#f2f8ff] border-sky-200 border-l-4 border-l-sky-500 text-[#0b1933]'
          : dark
          ? 'bg-[#201835] border-rose-400/35 border-l-4 border-l-rose-400 text-white'
          : 'bg-[#fff5f8] border-rose-200 border-l-4 border-l-rose-500 text-[#0b1933]';

        // Visual back-and-forth rhythm: 성찬 leans left, 민아 indents subtly right!
        const rhythmOffset = isMina
          ? compactLandscape
            ? 'ml-4 sm:ml-7'
            : 'ml-3 sm:ml-5'
          : isSeongchan
          ? compactLandscape
            ? 'mr-4 sm:mr-7'
            : 'mr-2 sm:mr-4'
          : '';

        return (
          <React.Fragment key={i}>
            {line.section && (
              <div className="pt-1.5 pb-0.5 flex items-center gap-2">
                <span
                  className={`text-[11px] font-black tracking-wide px-2 py-0.5 rounded-md ${
                    dark
                      ? 'bg-white/8 text-[#f2c75c]'
                      : 'bg-[#eef4ff] text-[#03317b]'
                  }`}
                >
                  {line.section}
                </span>
                <div className={`h-px flex-1 ${dark ? 'bg-white/10' : 'bg-slate-200'}`} />
              </div>
            )}

            <div
              role="button"
              tabIndex={0}
              onClick={() => handleToggleLineBookmark(currentCue.id, i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleToggleLineBookmark(currentCue.id, i);
                }
              }}
              className={`mc-script-line rounded-2xl border transition cursor-pointer select-none ${
                compactLandscape ? 'px-3 py-2' : 'px-3.5 py-3'
              } ${cardTone} ${rhythmOffset} ${
                isBookmarked
                  ? 'ring-2 ring-[#f2c75c] shadow-lg shadow-amber-500/15 scale-[1.005]'
                  : isHighlightedByRole
                  ? 'ring-1 ring-white/25'
                  : ''
              } ${isDimmedByRole && !isBookmarked ? 'opacity-50' : 'opacity-100'}`}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={`mt-0.5 px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 ${badgeStyle}`}
                >
                  {line.speaker}
                </span>
                <p
                  className={`${
                    isCue ? 'text-xs sm:text-sm leading-snug' : scriptTextClass
                  } font-bold break-keep flex-1`}
                >
                  {line.text}
                </p>
                {isBookmarked && (
                  <span className="shrink-0 text-[10px] font-black px-1.5 py-0.5 rounded bg-[#f2c75c] text-slate-950">
                    여기!
                  </span>
                )}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );

  // =========================================================================
  // LANDSCAPE 2-COLUMN SPLIT TELEPROMPTER (Phone rotated sideways / Tablet)
  // Left: Compact 16-step cue sidebar  |  Right: Wide 주거니받거니 script pane
  // =========================================================================
  if (isLandscapeSplit) {
    const shortTitle = MC_CUE_SHORT_LABELS[currentCue.id] ?? currentCue.title;
    return (
      <div
        className={`h-[100dvh] w-full overflow-hidden flex transition-colors ${
          dark ? 'bg-[#060d1c] text-slate-100' : 'bg-[#f4f7fc] text-[#0b1933]'
        }`}
        style={{
          paddingLeft: 'env(safe-area-inset-left)',
          paddingRight: 'max(0.25rem, calc(env(safe-area-inset-right) * 0.25))',
        }}
      >
        {/* LEFT SIDEBAR: Compact Scannable 16-Step Cue Sheet */}
        <aside
          aria-label="사회자 식순 목록"
          className={`w-[154px] sm:w-[176px] lg:w-[220px] shrink-0 h-full flex flex-col border-r ${
            dark ? 'bg-[#081226] border-white/10' : 'bg-white border-slate-200'
          }`}
        >
          {/* Sidebar Mini Header */}
          <div
            className={`px-2 py-1 border-b flex items-center justify-between gap-1 shrink-0 ${
              dark ? 'border-white/10 bg-[#050b18]' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full brand-gold-badge text-[10px] font-black truncate">
              <Mic className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">{mcDisplayBadge}</span>
            </span>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={toggleSplitLayout}
                title="세로 1단 카드로 보기"
                className={`mc-compact-btn p-1 rounded-md cursor-pointer transition ${
                  dark
                    ? 'bg-white/8 text-slate-300 hover:bg-white/16'
                    : 'bg-slate-200/70 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Smartphone className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setDarkStageMode((v) => !v)}
                title={dark ? '라이트 모드' : '무대 암전 다크 모드'}
                className={`mc-compact-btn p-1 rounded-md cursor-pointer transition ${
                  dark
                    ? 'bg-amber-400/20 text-[#fde9a7]'
                    : 'bg-slate-200/70 text-slate-700'
                }`}
              >
                {dark ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={onExitRole}
                title="로그아웃"
                className={`mc-compact-btn p-1 rounded-md cursor-pointer transition ${
                  dark
                    ? 'bg-white/8 hover:bg-rose-600/70 text-slate-300'
                    : 'bg-slate-200/70 hover:bg-rose-100 text-slate-600'
                }`}
              >
                <LogOut className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Scrollable 16-Step Compact Cue List */}
          <div className="flex-1 overflow-y-auto py-1 px-1 space-y-0.5">
            {EVENT_SHOW_CUE_ITEMS.map((item, idx) => {
              const active = viewMode !== 'AWARDS' && idx === safeIdx;
              const done = isDone(item.id);
              const shortLabel = MC_CUE_SHORT_LABELS[item.id] ?? item.title;
              const lightEmoji = item.lightBadge ? item.lightBadge.split(' ')[0] : null;

              return (
                <React.Fragment key={item.id}>
                  {item.afterWatchNight && (
                    <div
                      className={`mt-1 mb-0.5 px-1.5 py-0.5 rounded text-[9px] font-black text-center ${
                        dark
                          ? 'bg-purple-950/90 text-purple-200 border border-purple-400/35'
                          : 'bg-purple-50 text-purple-800 border border-purple-200'
                      }`}
                    >
                      🌙 송구영신 후
                    </div>
                  )}
                  <button
                    ref={(el) => {
                      sideItemRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => {
                      setStepIdx(idx);
                      setViewMode('CARD');
                    }}
                    className={`mc-side-row w-full text-left px-1.5 py-1 rounded-lg flex items-center gap-1 transition cursor-pointer ${
                      active
                        ? 'brand-gold-badge shadow-md ring-1 ring-[#fde9a7]/80'
                        : done
                        ? dark
                          ? 'bg-emerald-950/40 text-emerald-300/85 hover:bg-emerald-950/70'
                          : 'bg-emerald-50/80 text-emerald-900 hover:bg-emerald-100'
                        : dark
                        ? 'text-slate-300 hover:bg-white/8'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-black tabular-nums px-1 py-0.5 rounded shrink-0 ${
                        active
                          ? 'bg-[#03317b] text-[#fde9a7]'
                          : done
                          ? 'bg-emerald-500 text-slate-950'
                          : dark
                          ? 'bg-white/10 text-slate-300'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {done && !active ? '✓' : item.orderNo}
                    </span>
                    {lightEmoji && <span className="text-[10px] shrink-0">{lightEmoji}</span>}
                    <span className="text-[11px] font-black truncate flex-1 whitespace-nowrap">
                      {shortLabel}
                    </span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* Sidebar Bottom Pinned Award Shortcut */}
          <div
            className={`p-1 border-t shrink-0 ${
              dark ? 'border-white/10 bg-[#050b18]' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'AWARDS' ? 'CARD' : 'AWARDS'))}
              className={`mc-compact-btn w-full py-1 px-1.5 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer transition ${
                viewMode === 'AWARDS'
                  ? 'bg-[#03317b] text-[#fde9a7] ring-1 ring-[#f2c75c]'
                  : talentAwards.isEvaluationFinalized
                  ? 'bg-emerald-500 text-slate-950 animate-pulse'
                  : dark
                  ? 'bg-white/10 text-amber-200 hover:bg-white/16'
                  : 'bg-amber-50 text-amber-900 border border-amber-200'
              }`}
            >
              <Trophy className="w-3 h-3 shrink-0" />
              <span className="truncate whitespace-nowrap">
                {talentAwards.isEvaluationFinalized ? '시상 OPEN!' : '🏆 시상 명단'}
              </span>
            </button>
          </div>
        </aside>

        {/* RIGHT MAIN AREA: Wide Back-and-Forth Dialogue Teleprompter */}
        <main className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          {viewMode === 'AWARDS' ? (
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-base font-black text-[#f2c75c]">🏆 실시간 장기자랑 시상 명단</h1>
                <button
                  type="button"
                  onClick={() => setViewMode('CARD')}
                  className="mc-compact-btn px-3 py-1 rounded-xl bg-[#03317b] text-[#fde9a7] text-xs font-black cursor-pointer"
                >
                  ← 대본으로 돌아가기
                </button>
              </div>
              <TalentEvaluationReport
                talentState={talentState}
                talentAwards={talentAwards}
                viewerRoleLabel="사회자"
                largeFont={fontScale !== 'MD'}
                defaultExpandedWhenFinalized
              />
            </div>
          ) : (
            <>
              {/* Ultra-Slim 1-Row Top Toolbar (~38px tall -> ~88% screen height for pure dialogue!) */}
              <header
                className={`px-2.5 py-1 border-b flex items-center justify-between gap-1.5 shrink-0 ${
                  dark ? 'bg-[#081226]/95 border-white/10' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span className="px-1.5 py-0.5 rounded bg-[#03317b] text-[#fde9a7] text-[10px] font-black tabular-nums shrink-0 whitespace-nowrap">
                    {currentCue.orderNo}/{totalSteps}
                  </span>
                  <h1 className="text-xs sm:text-sm font-black whitespace-nowrap overflow-hidden text-ellipsis min-w-0">
                    {shortTitle}
                  </h1>
                  {currentCue.lightBadge && (
                    <span className="hidden md:inline-flex px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black shrink-0 whitespace-nowrap">
                      {currentCue.lightBadge}
                    </span>
                  )}
                </div>

                {/* Right Compact Controls: Role Spotlight + Font + Cue Toggle + Check + Prev/Next */}
                <div className="flex items-center gap-1 shrink-0">
                  <div
                    className={`inline-flex rounded-lg p-0.5 text-[10px] font-black ${
                      dark ? 'bg-white/8' : 'bg-slate-100'
                    }`}
                  >
                    {(['ALL', '성찬', '민아'] as const).map((r) => {
                      const active = speakerFocus === r;
                      const activeCls =
                        r === '성찬'
                          ? 'bg-sky-400 text-slate-950'
                          : r === '민아'
                          ? 'bg-rose-400 text-slate-950'
                          : 'bg-[#03317b] text-[#fde9a7]';
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setSpeakerFocus(r)}
                          className={`mc-compact-btn px-1.5 py-0.5 rounded-md cursor-pointer transition whitespace-nowrap ${
                            active
                              ? activeCls
                              : dark
                              ? 'text-slate-400 hover:text-white'
                              : 'text-slate-600'
                          }`}
                        >
                          {r === 'ALL' ? '전체' : r}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={cycleFontScale}
                    title="글씨 크기 변경"
                    className={`mc-compact-btn inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg text-[10px] font-black cursor-pointer whitespace-nowrap ${
                      dark
                        ? 'bg-white/10 text-[#fde9a7] hover:bg-white/18'
                        : 'bg-[#eef4ff] text-[#03317b]'
                    }`}
                  >
                    <Type className="w-3 h-3" />
                    <span>{fontLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStageCueExpanded((v) => !v)}
                    title="무대 조명·동선 큐 보기/숨기기"
                    className={`mc-compact-btn inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg text-[10px] font-black cursor-pointer whitespace-nowrap ${
                      stageCueExpanded
                        ? 'bg-amber-400 text-slate-950'
                        : dark
                        ? 'bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
                        : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }`}
                  >
                    <span>💡</span>
                    {stageCueExpanded ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setMcCheckedIds((prev) => ({
                        ...prev,
                        [currentCue.id]: !prev[currentCue.id],
                      }))
                    }
                    title="이 식순 완료 체크"
                    className={`mc-compact-btn px-1.5 py-0.5 rounded-lg text-[10px] font-black inline-flex items-center justify-center cursor-pointer ${
                      isDone(currentCue.id)
                        ? 'bg-emerald-500 text-slate-950'
                        : dark
                        ? 'bg-white/10 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </button>

                  <button
                    type="button"
                    disabled={safeIdx === 0}
                    onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                    title="이전 식순"
                    className={`mc-compact-btn p-1 rounded-lg disabled:opacity-30 cursor-pointer ${
                      dark ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={safeIdx >= totalSteps - 1}
                    onClick={() => setStepIdx((i) => Math.min(totalSteps - 1, i + 1))}
                    title="다음 식순"
                    className="mc-compact-btn p-1 rounded-lg brand-gold-btn disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </header>

              {/* Optional Collapsible Lighting/Stage Cue Bar (Hidden by default in landscape to maximize dialogue space!) */}
              {stageCueExpanded && (
                <div
                  className={`px-3 py-1.5 border-b text-[11px] font-bold shrink-0 ${
                    dark
                      ? 'bg-amber-400/12 border-amber-300/25 text-amber-200'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  💡 {currentCue.title} — {currentCue.stageNotes}
                  {currentCue.timeHint ? ` · (${currentCue.timeHint})` : ''}
                </div>
              )}

              {/* Scrollable Main Dialogue Script Pane */}
              <div
                ref={scriptScrollRef}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="flex-1 overflow-y-auto px-2.5 sm:px-4 py-2 space-y-2"
              >
                {currentCue.afterWatchNight && (
                  <div className="rounded-xl px-3 py-1.5 bg-purple-900/80 border border-purple-400/50 text-purple-100 text-[11px] font-black text-center">
                    🌙 시온의 밤 본행사 종료 → 송구영신예배 후 별도 진행 순서입니다
                  </div>
                )}

                {renderScriptLines(scriptLines, true)}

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

                {/* Bottom Next-Step Bar inside Scroll Area */}
                <div className="pt-2 pb-4 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeIdx === 0}
                    onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-black inline-flex items-center gap-1 disabled:opacity-30 cursor-pointer ${
                      dark ? 'bg-white/10 text-white' : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    이전
                  </button>
                  {nextCue ? (
                    <button
                      type="button"
                      onClick={() => setStepIdx(safeIdx + 1)}
                      className="flex-1 py-2.5 px-4 rounded-xl brand-gold-btn font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
                    >
                      <span>
                        다음 식순: {nextCue.orderNo}. {MC_CUE_SHORT_LABELS[nextCue.id] ?? nextCue.title}
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <div className="flex-1 text-center text-xs font-bold text-slate-400">
                      마지막 식순입니다
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    );
  }

  // =========================================================================
  // PORTRAIT 1-HAND SWIPEABLE CUE-CARD TELEPROMPTER
  // =========================================================================
  return (
    <div
      className={`min-h-[100dvh] pb-28 transition-colors ${
        dark ? 'bg-[#070e1d] text-slate-100' : 'bg-[#f4f7fc] text-[#0b1933]'
      }`}
    >
      {/* SLIM STICKY TOP BAR */}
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
              onClick={toggleSplitLayout}
              title="2단 가로 대본 화면으로 전환 (폰을 눕히면 자동 전환)"
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer transition ${
                dark
                  ? 'bg-white/10 hover:bg-white/18 text-sky-200'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">2단</span>
            </button>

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

        {/* 3-Tab Mode Switcher */}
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
        {/* MODE 1: SWIPEABLE 1-BY-1 MOBILE CUE-CARD TELEPROMPTER */}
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

            {currentCue.afterWatchNight && (
              <div className="rounded-2xl px-3.5 py-2 bg-purple-900/80 border border-purple-400/50 text-purple-100 text-xs font-black text-center">
                🌙 시온의 밤 본행사 종료 → 송구영신예배 후 별도 진행 순서입니다
              </div>
            )}

            {/* Main Swipeable Cue Card */}
            <article
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className={`rounded-3xl border p-4 sm:p-6 space-y-3.5 shadow-xl transition ${
                dark
                  ? 'bg-[#0f1b36] border-white/12'
                  : 'bg-white border-slate-200'
              }`}
            >
              {/* Card Header */}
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

              {/* Role Spotlight Bar + Landscape Tip */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div
                  className={`inline-flex rounded-xl p-0.5 text-[11px] font-black ${
                    dark ? 'bg-white/8' : 'bg-slate-100'
                  }`}
                >
                  {(['ALL', '성찬', '민아'] as const).map((r) => {
                    const active = speakerFocus === r;
                    const activeCls =
                      r === '성찬'
                        ? 'bg-sky-400 text-slate-950'
                        : r === '민아'
                        ? 'bg-rose-400 text-slate-950'
                        : 'bg-[#03317b] text-[#fde9a7]';
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setSpeakerFocus(r)}
                        className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                          active
                            ? activeCls
                            : dark
                            ? 'text-slate-400 hover:text-white'
                            : 'text-slate-600'
                        }`}
                      >
                        {r === 'ALL' ? '전체 보기' : `${r} 강조`}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] font-bold text-slate-400">
                  📱 폰을 가로로 눕히면 2단 대본 자동 전환 · 줄 터치 시 책갈피
                </span>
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

              {/* MC Teleprompter Script Lines */}
              {renderScriptLines(scriptLines, false)}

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
              👈 좌우로 밀거나 아래 버튼으로 이동 · 가로 회전 시 사이드 식순 + 대형 대본 👉
            </p>
          </>
        )}

        {/* MODE 2: FULL 16-STEP RUNDOWN LIST */}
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

        {/* MODE 3: LIVE TALENT SHOW AWARD RESULTS */}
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

      {/* THUMB-ZONE FIXED BOTTOM BAR (Portrait) */}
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
