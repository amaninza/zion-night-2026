import React, { useMemo, useRef, useState } from 'react';
import { Award, Clock, Search, Sparkles, Trophy } from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import {
  DEPARTMENT_BADGE_STYLES,
  formatKoreanText,
  getAdaptiveMottoSizeClass,
} from '../lib/styles';
import type { EventPhase, ParticipantRecord, RankedMottoEntry } from '../lib/types';
import { MottoFeedBoard } from './MottoFeedBoard';

interface RankingBoardProps {
  phase: EventPhase;
  yearLabel: string;
  officialAnswer: string;
  rankedEntries: RankedMottoEntry[];
  participants: ParticipantRecord[];
  currentUserId?: string;
  onToggleLike: (targetId: string) => void;
}

export const RankingBoard: React.FC<RankingBoardProps> = ({
  phase,
  yearLabel,
  officialAnswer,
  rankedEntries,
  participants,
  currentUserId,
  onToggleLike,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedScoreId, setExpandedScoreId] = useState<string | null>(null);
  const myRowRef = useRef<HTMLDivElement | null>(null);

  const myRankEntry = useMemo(
    () => rankedEntries.find((r) => r.participantId === currentUserId),
    [rankedEntries, currentUserId]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rankedEntries;
    return rankedEntries.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q) ||
        item.mottoText.toLowerCase().includes(q)
    );
  }, [rankedEntries, searchQuery]);

  if (phase !== 'ANNOUNCED' || !officialAnswer.trim()) {
    return (
      <div className="space-y-6">
        <div className="brand-royal-hero rounded-[2rem] relative overflow-hidden text-white pt-8 pb-32 sm:pb-12 px-6 sm:px-36 md:px-44 text-center space-y-3">
          <div className="relative z-20 max-w-lg mx-auto space-y-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-1 rounded-full brand-gold-badge">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              입력 마감 · 공식 표어 발표 대기 중
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">
              송구영신예배에서 <span className="text-gold-gradient">{yearLabel} 표어</span>가 발표되면
              <br className="hidden sm:inline" /> 즉시 채점 순위가 공개됩니다!
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/85">
              표어가 발표되는 순간 핵심 단어·어순·조사·띄어쓰기 점수가 합산되어 전체 순위가 나타납니다.
            </p>
          </div>

          <img
            src={CHEONGRANGI_SRC}
            alt="청랑이"
            draggable={false}
            className="pointer-events-none select-none absolute -bottom-3 -left-3 sm:left-3 h-28 sm:h-34 w-auto drop-shadow-xl z-10"
          />
          <img
            src={CHEONGSUNI_SRC}
            alt="청순이"
            draggable={false}
            className="pointer-events-none select-none absolute -bottom-3 -right-3 sm:right-3 h-28 sm:h-34 w-auto drop-shadow-xl z-10"
          />
        </div>

        <MottoFeedBoard
          participants={participants}
          currentUserId={currentUserId}
          yearLabel={yearLabel}
          onToggleLike={onToggleLike}
        />
      </div>
    );
  }

  const scrollToMyRow = () => {
    setSearchQuery('');
    window.setTimeout(() => {
      myRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const topThree = rankedEntries.slice(0, 3);

  return (
    <div className="space-y-5 pb-28">
      {/* Editorial Gala Official Motto Banner with Large Left/Right 2D Mascot Bleed */}
      <section
        aria-label={`${yearLabel} 공식 표어 공지`}
        className="relative overflow-hidden brand-royal-hero text-white rounded-[2rem] pt-7 pb-28 sm:py-10 px-6 sm:px-36 md:px-44 text-center"
      >
        <div className="relative z-20 max-w-xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full brand-gold-badge font-extrabold text-xs mb-3">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {yearLabel} 공식 표어 발표
          </div>
          <h2 className="font-jua text-3xl sm:text-5xl text-gold-gradient tracking-wide drop-shadow my-1 quote-balanced">
            “{formatKoreanText(officialAnswer)}”
          </h2>
          <p className="text-xs sm:text-sm text-blue-100/85 mt-3">
            총 <strong>{rankedEntries.length}명</strong> 채점 완료 · 핵심어(45) + 어순(25) + 조사(15) + 띄어쓰기(15)
            <br className="hidden sm:inline" /> · 예배 현장 참석 본인 한정 시상
          </p>
        </div>

        <img
          src={CHEONGRANGI_AWARD_SRC}
          alt="트로피를 든 청랑이"
          draggable={false}
          className="pointer-events-none select-none absolute -bottom-3 -left-2 sm:left-3 h-28 sm:h-38 w-auto drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)] z-10"
        />
        <img
          src={CHEONGSUNI_SRC}
          alt="풍등을 든 청순이"
          draggable={false}
          className="pointer-events-none select-none absolute -bottom-3 -right-2 sm:right-3 h-28 sm:h-38 w-auto drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)] z-10"
        />
      </section>

      {/* Top 3 Podium Bento Showcase (Visible when not searching) */}
      {!searchQuery.trim() && topThree.length >= 3 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {topThree.map((item, idx) => {
            const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉';
            const isFirst = idx === 0;
            return (
              <div
                key={item.participantId}
                className={`p-5 relative overflow-hidden flex flex-col justify-between gap-2 ${
                  isFirst ? 'bento-card-gold ring-2 ring-[#e5b446]/60' : 'bento-card'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`px-2.5 py-1 rounded-xl text-xs font-black ${
                      isFirst ? 'brand-gold-badge' : 'bg-[#eef3fb] text-[#03317b]'
                    }`}
                  >
                    {medal} {item.isTied ? `공동 ${item.rank}위` : `${item.rank}위`}
                  </span>
                  <strong className="text-lg font-black text-[#03317b]">
                    {item.score.total}점
                  </strong>
                </div>
                <p
                  className={`font-jua ${getAdaptiveMottoSizeClass(
                    item.mottoText.length,
                    'podium'
                  )} text-[#0b1933] quote-balanced pt-1`}
                >
                  “{formatKoreanText(item.mottoText)}”
                </p>
                <div className="text-xs font-bold text-slate-500 pt-1 border-t border-slate-100">
                  {item.department} · <span className="text-[#0b1933] font-extrabold">{item.name}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Search Bar */}
      <search className="bento-card px-4 py-3 flex items-center gap-2.5">
        <Search className="w-5 h-5 text-[#03317b]/50 shrink-0" aria-hidden="true" />
        <label htmlFor="rank-search" className="sr-only">
          성함, 소속 회 또는 작성 표어 검색
        </label>
        <input
          id="rank-search"
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="성함, 소속 회, 또는 예상 표어 검색..."
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          className="w-full bg-transparent text-[#0b1933] placeholder:text-slate-400 border-0 focus:outline-none text-sm sm:text-base font-medium"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="text-xs font-bold text-[#03317b] px-2.5 py-1 rounded-lg bg-[#eef3fb] cursor-pointer shrink-0"
          >
            초기화
          </button>
        )}
      </search>

      {/* Clean Bento Ranked List */}
      <div className="space-y-2.5">
        {filteredEntries.map((entry) => {
          const isMine = entry.participantId === currentUserId;
          const deptStyle = DEPARTMENT_BADGE_STYLES[entry.department];
          const isExpanded = expandedScoreId === entry.participantId;

          const medalStyle =
            entry.rank === 1
              ? 'brand-gold-badge'
              : entry.rank === 2
              ? 'bg-slate-200 text-slate-900'
              : entry.rank === 3
              ? 'bg-amber-100 text-amber-950'
              : 'bg-[#eef3fb] text-[#03317b]';

          return (
            <div
              key={entry.participantId}
              ref={isMine ? myRowRef : undefined}
              className={`p-4 sm:p-5 transition ${
                isMine
                  ? 'bento-card-gold ring-2 ring-[#03317b]'
                  : 'bento-card'
              }`}
            >
              <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`px-3 py-1.5 rounded-xl font-black text-xs sm:text-sm shrink-0 text-center min-w-[4rem] ${medalStyle}`}
                  >
                    {entry.isTied ? `공동 ${entry.rank}위` : `${entry.rank}위`}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${deptStyle.bg} ${deptStyle.text} ${deptStyle.border}`}
                    >
                      {entry.department}
                    </span>
                    <span className="font-extrabold text-base text-[#0b1933]">
                      {entry.name}
                    </span>
                    {isMine && (
                      <span className="px-2 py-0.5 rounded-full bg-[#03317b] text-[#fde9a7] text-[11px] font-extrabold">
                        MY
                      </span>
                    )}
                    {entry.specialAwarded && (
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-700 text-white text-xs font-extrabold">
                        🏅 특별상
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setExpandedScoreId(isExpanded ? null : entry.participantId)
                  }
                  aria-expanded={isExpanded}
                  className="ml-auto px-3.5 py-1.5 rounded-xl bg-[#f2f5fb] hover:bg-[#e4ebf8] text-[#03317b] font-black text-sm sm:text-base shrink-0 transition cursor-pointer"
                >
                  {entry.score.total}점{' '}
                  <span className="text-[10px] font-semibold opacity-70 ml-0.5">
                    {isExpanded ? '▲' : '▼'}
                  </span>
                </button>
              </div>

              <p
                className={`mt-2 font-jua ${getAdaptiveMottoSizeClass(
                  entry.mottoText.length,
                  'card'
                )} text-slate-800 quote-balanced pl-1`}
              >
                “{formatKoreanText(entry.mottoText)}”
              </p>

              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-4 gap-2 text-xs text-center">
                  <div className="bg-[#f4f7fc] rounded-xl p-2">
                    <span className="text-slate-400 block text-[11px]">단어(45)</span>
                    <strong className="text-[#03317b] font-black">{entry.score.keywordScore}</strong>
                  </div>
                  <div className="bg-[#f4f7fc] rounded-xl p-2">
                    <span className="text-slate-400 block text-[11px]">어순(25)</span>
                    <strong className="text-[#03317b] font-black">{entry.score.orderScore}</strong>
                  </div>
                  <div className="bg-[#f4f7fc] rounded-xl p-2">
                    <span className="text-slate-400 block text-[11px]">조사(15)</span>
                    <strong className="text-[#03317b] font-black">{entry.score.particleScore}</strong>
                  </div>
                  <div className="bg-[#f4f7fc] rounded-xl p-2">
                    <span className="text-slate-400 block text-[11px]">띄어쓰기(15)</span>
                    <strong className="text-[#03317b] font-black">{entry.score.spacingScore}</strong>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Floating Frosted-Glass Sticky My Rank Dock */}
      {currentUserId && (
        <div
          role="region"
          aria-label="나의 표어 순위 고정 안내창"
          className="safe-bottom-bar z-40 pointer-events-none"
        >
          <div className="max-w-3xl mx-auto pointer-events-auto bg-[#011638]/92 backdrop-blur-xl text-white rounded-3xl p-3.5 sm:px-5 shadow-[0_18px_40px_rgba(1,16,44,0.55)] border border-[#f2c75c]/55 flex items-center justify-between gap-3">
            {myRankEntry ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <div className="brand-gold-badge font-black px-3.5 py-2 rounded-2xl text-center shrink-0">
                    <span className="block text-[10px] uppercase leading-none opacity-75">MY RANK</span>
                    <span className="text-base sm:text-lg leading-tight">
                      {myRankEntry.isTied ? `공동 ${myRankEntry.rank}위` : `${myRankEntry.rank}위`}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#fde9a7] font-bold truncate">
                      {myRankEntry.department} · {myRankEntry.name}
                    </div>
                    <div className="font-jua text-base sm:text-xl text-white truncate">
                      “{myRankEntry.mottoText}”
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-right">
                    <span className="block text-[10px] text-blue-200">SCORE</span>
                    <strong className="text-lg sm:text-2xl font-black text-[#fde9a7]">
                      {myRankEntry.score.total}점
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={scrollToMyRow}
                    className="px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-xs font-extrabold text-[#fde9a7] transition cursor-pointer"
                  >
                    내 위치
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full flex items-center justify-between gap-2 text-xs sm:text-sm px-1">
                <span className="flex items-center gap-2 text-[#fde9a7] font-bold">
                  <Award className="w-5 h-5 shrink-0" />
                  올해의 한마디 참여 완료 (예상 표어는 미제출)
                </span>
                <Trophy className="w-5 h-5 text-[#fde9a7] shrink-0" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
