import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Laugh,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Type,
  UserX,
} from 'lucide-react';
import { CHEONGRANGI_AWARD_SRC, CHEONGSUNI_SRC } from '../lib/mascots';
import { DEPARTMENT_BADGE_STYLES, formatKoreanText } from '../lib/styles';
import type { RankedMottoEntry } from '../lib/types';

interface PastorViewProps {
  yearLabel: string;
  officialAnswer: string;
  rankedEntries: RankedMottoEntry[];
  onToggleCalledOnStage: (participantId: string) => void;
  onToggleAbsentOnStage: (participantId: string) => void;
  onToggleSpecialAward: (participantId: string) => void;
  onToggleStarred: (participantId: string) => void;
  onExitRole: () => void;
}

export const PastorView: React.FC<PastorViewProps> = ({
  yearLabel,
  officialAnswer,
  rankedEntries,
  onToggleCalledOnStage,
  onToggleAbsentOnStage,
  onToggleSpecialAward,
  onToggleStarred,
  onExitRole,
}) => {
  const [activeTab, setActiveTab] = useState<'HIGH_SCORE' | 'SPECIAL_FUNNY'>('HIGH_SCORE');
  const [funnyFilter, setFunnyFilter] = useState<'CURATED' | 'POPULAR' | 'AWARDED' | 'ALL_UNIQUE'>(
    'CURATED'
  );
  const [largeFont, setLargeFont] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Accidental Brush / Swipe Touch Guard (Default ON so scrolling on iPad/phone never triggers accidental clicks!)
  const [touchGuardOn, setTouchGuardOn] = useState(true);
  const [armedActionKey, setArmedActionKey] = useState<string | null>(null);
  const armScrollYRef = useRef<number>(0);
  const armTimerRef = useRef<number>(0);

  const clearArmedAction = useCallback(() => {
    if (armTimerRef.current) {
      window.clearTimeout(armTimerRef.current);
      armTimerRef.current = 0;
    }
    setArmedActionKey(null);
  }, []);

  useEffect(() => {
    if (!armedActionKey) return;
    const onScroll = () => {
      if (Math.abs(window.scrollY - armScrollYRef.current) > 16) {
        clearArmedAction();
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [armedActionKey, clearArmedAction]);

  useEffect(() => () => clearArmedAction(), [clearArmedAction]);

  const runGuardedAction = useCallback(
    (actionKey: string, callback: () => void) => {
      if (!touchGuardOn) {
        callback();
        return;
      }
      if (armedActionKey === actionKey) {
        clearArmedAction();
        callback();
        return;
      }
      if (armTimerRef.current) window.clearTimeout(armTimerRef.current);
      armScrollYRef.current = window.scrollY;
      setArmedActionKey(actionKey);
      armTimerRef.current = window.setTimeout(() => {
        setArmedActionKey((cur) => (cur === actionKey ? null : cur));
      }, 2600);
    },
    [touchGuardOn, armedActionKey, clearArmedAction]
  );

  // Special / Wacky / Creative Motto Candidates
  const specialCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let base = [...rankedEntries];

    if (funnyFilter === 'CURATED') {
      // Starred by admin OR witty lower-score unique entries with good length
      base = base.filter(
        (e) => e.pastorStarred || e.specialAwarded || (e.score.total <= 45 && e.mottoText.length >= 10)
      );
      base.sort((a, b) => {
        if (a.pastorStarred !== b.pastorStarred) return a.pastorStarred ? -1 : 1;
        return b.likes - a.likes;
      });
    } else if (funnyFilter === 'POPULAR') {
      base.sort((a, b) => b.likes - a.likes);
    } else if (funnyFilter === 'AWARDED') {
      base = base.filter((e) => e.specialAwarded);
    } else {
      // ALL_UNIQUE: sort ascending by score so the wackiest/most unexpected ones appear first!
      base.sort((a, b) => a.score.total - b.score.total || b.likes - a.likes);
    }

    if (q) {
      base = base.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.department.toLowerCase().includes(q) ||
          e.mottoText.toLowerCase().includes(q)
      );
    }
    return base;
  }, [rankedEntries, funnyFilter, searchQuery]);

  const highScorers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rankedEntries;
    return rankedEntries.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.mottoText.toLowerCase().includes(q)
    );
  }, [rankedEntries, searchQuery]);

  const awardedCount = rankedEntries.filter((e) => e.specialAwarded).length;

  return (
    <div className="max-w-5xl mx-auto py-4 px-4 space-y-5 pb-16">
      {/* Stage Podium Header with Large Left/Right 2D Mascot Bleed */}
      <header className="brand-royal-hero text-white rounded-[2rem] p-5 sm:p-8 relative overflow-hidden space-y-5">
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full brand-gold-badge font-extrabold text-xs">
              🎤 담임강사님 단상 시상 뷰
            </span>
            <span className="text-xs text-blue-200 font-semibold">현장 본인 확인 시상</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                clearArmedAction();
                setTouchGuardOn((v) => !v);
              }}
              aria-pressed={touchGuardOn}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                touchGuardOn
                  ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-md'
                  : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {touchGuardOn ? '스침 오터치 방지 ON (2번 터치)' : '원터치 모드'}
            </button>
            <button
              type="button"
              onClick={() => setLargeFont((v) => !v)}
              aria-pressed={largeFont}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                largeFont
                  ? 'brand-gold-badge'
                  : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              {largeFont ? '큰 글씨 ON' : '기본 글씨'}
            </button>
            <button
              type="button"
              onClick={() => runGuardedAction('exit-pastor', onExitRole)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer transition ${
                armedActionKey === 'exit-pastor'
                  ? 'bg-amber-400 text-slate-950 font-extrabold ring-2 ring-white'
                  : 'bg-white/12 hover:bg-white/22 text-white'
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
              {armedActionKey === 'exit-pastor' ? '한 번 더 눌러 나가기' : '나가기'}
            </button>
          </div>
        </div>

        <div className="relative z-20 text-center py-2 max-w-xl mx-auto lg:px-10">
          <span className="text-xs font-bold text-[#fde9a7] block mb-1">
            {yearLabel} 신천지 공식 표어 기준 ({rankedEntries.length}명)
          </span>
          <h1 className="font-jua text-3xl sm:text-5xl text-gold-gradient tracking-wide">
            “{officialAnswer || '신천지 공식 표어 발표 전'}”
          </h1>
        </div>

        {/* Main 2-Mode Switcher — padded on lg so flanking mascots never cover buttons */}
        <div className="relative z-20 lg:px-40">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl mx-auto">
            <button
              type="button"
              onClick={() => setActiveTab('HIGH_SCORE')}
              className={`py-3.5 px-4 rounded-2xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition cursor-pointer ${
                activeTab === 'HIGH_SCORE'
                  ? 'brand-gold-btn'
                  : 'bg-white/12 backdrop-blur-md text-blue-100 hover:bg-white/20 border border-white/15'
              }`}
            >
              <Trophy className="w-5 h-5" />
              1. 고득점 순위 시상 (1위~)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('SPECIAL_FUNNY')}
              className={`py-3.5 px-4 rounded-2xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition cursor-pointer ${
                activeTab === 'SPECIAL_FUNNY'
                  ? 'brand-gold-btn'
                  : 'bg-white/12 backdrop-blur-md text-blue-100 hover:bg-white/20 border border-white/15'
              }`}
            >
              <Sparkles className="w-5 h-5" />
              2. 이색·재밌는 표어 특별상 ({awardedCount})
            </button>
          </div>
        </div>

        <img
          src={CHEONGRANGI_AWARD_SRC}
          alt=""
          aria-hidden="true"
          className="hidden lg:block pointer-events-none select-none absolute -bottom-3 left-3 h-36 w-auto drop-shadow-2xl z-10"
        />
        <img
          src={CHEONGSUNI_SRC}
          alt=""
          aria-hidden="true"
          className="hidden lg:block pointer-events-none select-none absolute -bottom-3 right-3 h-36 w-auto drop-shadow-2xl z-10"
        />
      </header>

      {/* Search Filter */}
      <search className="bg-white rounded-2xl p-3 border border-stone-200 shadow-sm flex items-center gap-2">
        <Search className="w-5 h-5 text-stone-400 ml-1 shrink-0" />
        <label htmlFor="pastor-search" className="sr-only">
          표어 또는 성함 검색
        </label>
        <input
          id="pastor-search"
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="성함, 소속 회 또는 표어 키워드로 빠른 찾기..."
          className="w-full border-0 bg-transparent focus:outline-none text-stone-800"
        />
      </search>

      {/* TAB 1: HIGH SCORE PODIUM LIST */}
      {activeTab === 'HIGH_SCORE' && (
        <div className="space-y-3.5">
          {highScorers.map((entry) => {
            const deptBadge = DEPARTMENT_BADGE_STYLES[entry.department];
            const timeStr = new Date(entry.submittedAt).toLocaleTimeString('ko-KR', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });

            return (
              <article
                key={entry.participantId}
                className={`rounded-3xl border-2 p-5 sm:p-6 transition shadow-sm ${
                  entry.absentOnStage
                    ? 'bg-rose-50/70 border-rose-300 opacity-65'
                    : entry.calledOnStage
                    ? 'bg-stone-100/90 border-stone-300 opacity-70'
                    : entry.rank <= 3
                    ? 'bg-white border-amber-400 shadow-md'
                    : 'bg-white border-stone-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span
                      className={`px-4 py-1.5 rounded-2xl font-extrabold ${
                        largeFont ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'
                      } ${
                        entry.absentOnStage
                          ? 'bg-rose-200 text-rose-900 line-through'
                          : entry.rank === 1
                          ? 'bg-amber-400 text-amber-950'
                          : entry.rank === 2
                          ? 'bg-slate-200 text-slate-900'
                          : entry.rank === 3
                          ? 'bg-orange-200 text-orange-950'
                          : 'bg-stone-100 text-stone-800'
                      }`}
                    >
                      {!entry.absentOnStage && entry.rank === 1 && '🥇 '}
                      {!entry.absentOnStage && entry.rank === 2 && '🥈 '}
                      {!entry.absentOnStage && entry.rank === 3 && '🥉 '}
                      {entry.isTied ? `공동 ${entry.rank}위` : `${entry.rank}위`}
                    </span>

                    <span
                      className={`px-3.5 py-1 rounded-full font-extrabold border ${
                        largeFont ? 'text-base' : 'text-xs'
                      } ${deptBadge.bg} ${deptBadge.text} ${deptBadge.border}`}
                    >
                      {entry.department}
                    </span>

                    <strong
                      className={`font-extrabold text-stone-950 ${
                        largeFont ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl'
                      } ${entry.absentOnStage ? 'line-through text-rose-800' : ''}`}
                    >
                      {entry.name}
                    </strong>

                    {entry.absentOnStage && (
                      <span className="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-extrabold">
                        🏃 현장 불참 · 차순위 승계
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap ml-auto">
                    <span
                      className={`font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-4 py-1.5 rounded-2xl ${
                        largeFont ? 'text-xl sm:text-2xl' : 'text-base'
                      }`}
                    >
                      {entry.score.total}점
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        runGuardedAction(`absent:${entry.participantId}`, () =>
                          onToggleAbsentOnStage(entry.participantId)
                        )
                      }
                      aria-pressed={entry.absentOnStage}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl font-extrabold text-sm transition cursor-pointer ${
                        armedActionKey === `absent:${entry.participantId}`
                          ? 'bg-amber-400 text-slate-950 ring-2 ring-rose-600 shadow-md'
                          : entry.absentOnStage
                          ? 'bg-rose-600 text-white'
                          : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                      }`}
                    >
                      <UserX className="w-4 h-4" />
                      {armedActionKey === `absent:${entry.participantId}`
                        ? '👆 한 번 더 눌러 확정'
                        : entry.absentOnStage
                        ? '불참 취소'
                        : '현장 불참'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runGuardedAction(`called:${entry.participantId}`, () =>
                          onToggleCalledOnStage(entry.participantId)
                        )
                      }
                      aria-pressed={entry.calledOnStage}
                      className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl font-extrabold text-sm transition cursor-pointer ${
                        armedActionKey === `called:${entry.participantId}`
                          ? 'bg-amber-400 text-slate-950 ring-2 ring-emerald-600 shadow-md'
                          : entry.calledOnStage
                          ? 'bg-emerald-600 text-white'
                          : 'bg-stone-100 hover:bg-emerald-50 text-stone-700 border border-stone-300'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                      {armedActionKey === `called:${entry.participantId}`
                        ? '👆 한 번 더 눌러 확정'
                        : entry.calledOnStage
                        ? '호명 완료됨'
                        : '호명 체크'}
                    </button>
                  </div>
                </div>

                <p
                  className={`font-jua text-stone-900 quote-balanced mt-3.5 ${
                    largeFont ? 'text-2xl sm:text-4xl leading-snug' : 'text-xl sm:text-2xl leading-snug'
                  }`}
                >
                  “{formatKoreanText(entry.mottoText)}”
                </p>

                <div className="mt-3 pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-stone-500">
                  <span>
                    세부 채점: 핵심어 {entry.score.keywordScore}/45 · 어순 {entry.score.orderScore}/25 · 조사{' '}
                    {entry.score.particleScore}/15 · 띄어쓰기 {entry.score.spacingScore}/15
                  </span>
                  <span>제출 시각: {timeStr}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* TAB 2: SPECIAL / WACKY / FUNNY MOTTOS FOR PASTOR SELECTION */}
      {activeTab === 'SPECIAL_FUNNY' && (
        <div className="space-y-4">
          <div className="bg-purple-50 border-2 border-purple-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-purple-950 text-base sm:text-lg">
                ✨ 기발하고 엉뚱한 이색 표어 특별상 후보
              </h2>
              <p className="text-xs sm:text-sm text-purple-900/80">
                채점 점수와 무관하게 유쾌하고 재치 넘치는 표어들입니다. 강사님께서 마음에 드는 표어를 직접 보시고 호명·선정하실 수 있습니다!
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFunnyFilter('CURATED')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition ${
                  funnyFilter === 'CURATED'
                    ? 'bg-purple-700 text-white shadow-sm'
                    : 'bg-white text-purple-900 border border-purple-200'
                }`}
              >
                ⭐ 추천 이색·엉뚱 표어
              </button>
              <button
                type="button"
                onClick={() => setFunnyFilter('POPULAR')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition ${
                  funnyFilter === 'POPULAR'
                    ? 'bg-purple-700 text-white shadow-sm'
                    : 'bg-white text-purple-900 border border-purple-200'
                }`}
              >
                🤣 성도 공감순
              </button>
              <button
                type="button"
                onClick={() => setFunnyFilter('AWARDED')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition ${
                  funnyFilter === 'AWARDED'
                    ? 'bg-purple-700 text-white shadow-sm'
                    : 'bg-white text-purple-900 border border-purple-200'
                }`}
              >
                🏅 선정 완료 ({awardedCount})
              </button>
              <button
                type="button"
                onClick={() => setFunnyFilter('ALL_UNIQUE')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition ${
                  funnyFilter === 'ALL_UNIQUE'
                    ? 'bg-purple-700 text-white shadow-sm'
                    : 'bg-white text-purple-900 border border-purple-200'
                }`}
              >
                전체 엉뚱순 탐색
              </button>
            </div>
          </div>

          {specialCandidates.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center text-stone-500 font-bold border border-stone-200">
              해당 조건의 표어가 없습니다. 다른 필터 탭을 눌러보세요!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {specialCandidates.map((entry) => {
                const deptBadge = DEPARTMENT_BADGE_STYLES[entry.department];
                return (
                  <article
                    key={entry.participantId}
                    className={`rounded-3xl border-2 p-6 flex flex-col justify-between gap-4 transition shadow-sm ${
                      entry.specialAwarded
                        ? 'bg-purple-50/90 border-purple-500 ring-2 ring-purple-300 shadow-md'
                        : 'bg-white border-stone-200 hover:border-purple-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-3 py-1 rounded-full font-extrabold border text-sm ${deptBadge.bg} ${deptBadge.text} ${deptBadge.border}`}
                        >
                          {entry.department}
                        </span>
                        <strong
                          className={`font-extrabold text-stone-950 ${
                            largeFont ? 'text-2xl' : 'text-lg'
                          }`}
                        >
                          {entry.name}
                        </strong>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold">
                          <Laugh className="w-3.5 h-3.5" />
                          공감 {entry.likes}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            runGuardedAction(`star:${entry.participantId}`, () =>
                              onToggleStarred(entry.participantId)
                            )
                          }
                          aria-label="추천 후보 별표 토글"
                          className={`px-2.5 py-2 rounded-xl border cursor-pointer text-xs font-extrabold transition ${
                            armedActionKey === `star:${entry.participantId}`
                              ? 'bg-amber-400 border-amber-600 text-slate-950'
                              : entry.pastorStarred
                              ? 'bg-amber-100 border-amber-300 text-amber-600'
                              : 'bg-stone-50 border-stone-200 text-stone-400'
                          }`}
                        >
                          {armedActionKey === `star:${entry.participantId}` ? (
                            '한번더!'
                          ) : (
                            <Star className="w-4 h-4 fill-current" />
                          )}
                        </button>
                      </div>
                    </div>

                    <p
                      className={`font-jua text-stone-900 quote-balanced py-2 ${
                        largeFont ? 'text-2xl sm:text-3xl leading-snug' : 'text-xl sm:text-2xl leading-snug'
                      }`}
                    >
                      “{formatKoreanText(entry.mottoText)}”
                    </p>

                    <div className="flex items-center justify-between pt-3 border-t border-stone-100 gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-stone-400">
                        정답 유사도 점수: {entry.score.total}점
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          runGuardedAction(`special:${entry.participantId}`, () =>
                            onToggleSpecialAward(entry.participantId)
                          )
                        }
                        aria-pressed={entry.specialAwarded}
                        className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl font-extrabold text-sm transition cursor-pointer ${
                          armedActionKey === `special:${entry.participantId}`
                            ? 'bg-amber-400 text-slate-950 ring-2 ring-purple-700 shadow-md'
                            : entry.specialAwarded
                            ? 'bg-purple-700 text-white shadow-md'
                            : 'bg-purple-100 hover:bg-purple-200 text-purple-900'
                        }`}
                      >
                        <Award className="w-4 h-4" />
                        {armedActionKey === `special:${entry.participantId}`
                          ? '👆 한 번 더 눌러 확정'
                          : entry.specialAwarded
                          ? '🏅 특별상 수상 선정됨!'
                          : '특별상으로 선정하기'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
