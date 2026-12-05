import React, { useMemo, useRef, useState } from 'react';
import { Award, Clock, Search, Sparkles, Trophy } from 'lucide-react';
import { CHEONGRANGI_SRC, CHEONGSUNI_SRC } from '../lib/mascots';
import { DEPARTMENT_BADGE_STYLES } from '../lib/styles';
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
        <div className="brand-royal-hero text-white rounded-3xl p-6 sm:p-8 text-center space-y-3">
          <div className="flex items-end justify-center gap-3">
            <img src={CHEONGRANGI_SRC} alt="청랑이" className="h-16 w-auto drop-shadow-md" />
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-[#fbe8a6]/50 flex items-center justify-center mb-1">
              <Clock className="w-6 h-6 text-[#fbe8a6]" aria-hidden="true" />
            </div>
            <img src={CHEONGSUNI_SRC} alt="청순이" className="h-17 w-auto drop-shadow-md" />
          </div>
          <span className="inline-block text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full brand-gold-badge">
            입력 마감 · 공식 표어 발표 대기 중
          </span>
          <h2 className="font-jua text-2xl sm:text-3xl text-white">
            송구영신예배에서 <span className="text-[#fbe8a6]">{yearLabel} 표어</span>가 발표되면 즉시 순위가 공개됩니다!
          </h2>
          <p className="text-sm text-blue-100/90 max-w-xl mx-auto">
            표어가 공표되는 순간 입력하신 예상 표어의 핵심 단어·배열 순서·조사·띄어쓰기 점수가 자동 합산되어 전체 순위와 내 등수가 나타납니다.
          </p>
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

  return (
    <div className="space-y-5 pb-28">
      {/* Top Official Motto Announcement Gala Card with Cheongrangi & Cheongsuni */}
      <section
        aria-label={`${yearLabel} 공식 표어 공지`}
        className="relative overflow-hidden brand-royal-hero text-white rounded-3xl p-6 sm:p-8 text-center"
      >
        <div className="flex items-center justify-center gap-4 sm:gap-8">
          <img
            src={CHEONGRANGI_SRC}
            alt="청랑이"
            className="hidden sm:block h-24 w-auto drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)] mascot-bob"
          />
          <div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full brand-gold-badge font-extrabold text-xs sm:text-sm mb-3">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              {yearLabel} 공식 표어 발표
            </div>
            <h2 className="font-jua text-3xl sm:text-5xl text-[#fbe8a6] tracking-wide drop-shadow my-1">
              “{officialAnswer}”
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/95 mt-3">
              총 <strong>{rankedEntries.length}명</strong> 참여 · 핵심어(45) + 어순(25) + 조사·음절(15) + 띄어쓰기(15) 정밀 채점 결과
              <br className="hidden sm:inline" /> (시상은 예배 현장에 계신 본인에게만 진행됩니다)
            </p>
          </div>
          <img
            src={CHEONGSUNI_SRC}
            alt="청순이"
            className="hidden sm:block h-25 w-auto drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)] mascot-bob"
            style={{ animationDelay: '0.8s' }}
          />
        </div>
      </section>

      {/* Search Bar */}
      <search className="bg-white rounded-2xl p-3 border-2 border-[#03317b]/15 shadow-xs flex items-center gap-2.5">
        <Search className="w-5 h-5 text-[#03317b]/60 ml-1 shrink-0" aria-hidden="true" />
        <label htmlFor="rank-search" className="sr-only">
          성함, 소속 회 또는 작성 표어 검색
        </label>
        <input
          id="rank-search"
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="성함, 소속 회, 또는 예상 표어로 검색..."
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          className="w-full bg-transparent text-slate-800 placeholder:text-slate-400 border-0 focus:outline-none text-sm sm:text-base"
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

      {/* Ranked List */}
      <div className="space-y-2.5">
        {filteredEntries.map((entry) => {
          const isMine = entry.participantId === currentUserId;
          const deptStyle = DEPARTMENT_BADGE_STYLES[entry.department];
          const isExpanded = expandedScoreId === entry.participantId;

          const medalStyle =
            entry.rank === 1
              ? 'brand-gold-badge'
              : entry.rank === 2
              ? 'bg-slate-200 text-slate-900 border border-slate-300'
              : entry.rank === 3
              ? 'bg-amber-100 text-amber-950 border border-amber-300'
              : 'bg-[#eef3fb] text-[#03317b]';

          return (
            <div
              key={entry.participantId}
              ref={isMine ? myRowRef : undefined}
              className={`rounded-2xl border-2 p-4 transition shadow-xs ${
                isMine
                  ? 'bg-[#fefaf0] border-[#e2b040] ring-2 ring-[#e2b040]/45'
                  : entry.rank <= 3
                  ? 'bg-white border-[#e2b040]/70 shadow-sm'
                  : 'bg-white border-[#03317b]/12'
              }`}
            >
              <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`px-3 py-1.5 rounded-xl font-extrabold text-sm sm:text-base shrink-0 text-center min-w-[4.2rem] ${medalStyle}`}
                  >
                    {entry.rank === 1 && '🥇 '}
                    {entry.rank === 2 && '🥈 '}
                    {entry.rank === 3 && '🥉 '}
                    {entry.isTied ? `공동 ${entry.rank}위` : `${entry.rank}위`}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${deptStyle.bg} ${deptStyle.text} ${deptStyle.border}`}
                    >
                      {entry.department}
                    </span>
                    <span className="font-extrabold text-base sm:text-lg text-[#021c47]">
                      {entry.name}
                    </span>
                    {isMine && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#03317b] text-[#fbe8a6] text-xs font-extrabold border border-[#e2b040]">
                        나
                      </span>
                    )}
                    {entry.specialAwarded && (
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-700 text-white text-xs font-extrabold">
                        🏅 특별상 선정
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
                  className="ml-auto px-3.5 py-1.5 rounded-xl bg-[#eef3fb] hover:bg-[#dce7f7] text-[#03317b] border border-[#03317b]/20 font-extrabold text-base sm:text-lg shrink-0 transition cursor-pointer"
                >
                  {entry.score.total}점{' '}
                  <span className="text-xs font-semibold opacity-75 ml-0.5">
                    {isExpanded ? '▲' : '▼'}
                  </span>
                </button>
              </div>

              <p className="mt-2.5 font-jua text-xl sm:text-2xl text-slate-800 pl-1">
                “{entry.mottoText}”
              </p>

              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-[#f4f7fc] rounded-xl p-2.5 border border-[#03317b]/15">
                    <span className="text-slate-500 block">핵심 단어 (45점)</span>
                    <strong className="text-[#03317b] text-sm">{entry.score.keywordScore}점</strong>
                  </div>
                  <div className="bg-[#f4f7fc] rounded-xl p-2.5 border border-[#03317b]/15">
                    <span className="text-slate-500 block">배열 순서 (25점)</span>
                    <strong className="text-[#03317b] text-sm">{entry.score.orderScore}점</strong>
                  </div>
                  <div className="bg-[#f4f7fc] rounded-xl p-2.5 border border-[#03317b]/15">
                    <span className="text-slate-500 block">조사·음절 (15점)</span>
                    <strong className="text-[#03317b] text-sm">{entry.score.particleScore}점</strong>
                  </div>
                  <div className="bg-[#f4f7fc] rounded-xl p-2.5 border border-[#03317b]/15">
                    <span className="text-slate-500 block">띄어쓰기 (15점)</span>
                    <strong className="text-[#03317b] text-sm">{entry.score.spacingScore}점</strong>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Sticky Bottom My Rank Box in Brand Royal Cobalt + Metallic Gold */}
      {currentUserId && (
        <div
          role="region"
          aria-label="나의 표어 순위 고정 안내창"
          className="safe-bottom-bar z-40 pointer-events-none"
        >
          <div className="max-w-3xl mx-auto pointer-events-auto brand-royal-hero text-white rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3">
            {myRankEntry ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <div className="brand-gold-badge font-extrabold px-3.5 py-2 rounded-xl text-center shrink-0">
                    <span className="block text-[10px] uppercase leading-none opacity-80">내 순위</span>
                    <span className="text-base sm:text-lg leading-tight">
                      {myRankEntry.isTied ? `공동 ${myRankEntry.rank}위` : `${myRankEntry.rank}위`}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-[#fbe8a6] font-bold truncate">
                      {myRankEntry.department} · {myRankEntry.name}
                    </div>
                    <div className="font-jua text-base sm:text-xl text-white truncate">
                      “{myRankEntry.mottoText}”
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <span className="block text-[11px] text-blue-200">내 점수</span>
                    <strong className="text-lg sm:text-2xl font-extrabold text-[#fbe8a6]">
                      {myRankEntry.score.total}점
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={scrollToMyRow}
                    className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-[#fbe8a6]/40 text-xs font-bold text-[#fbe8a6] transition cursor-pointer"
                  >
                    내 위치
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full flex items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2 text-[#fbe8a6] font-bold">
                  <Award className="w-5 h-5 shrink-0" />
                  올해의 한마디에 참여해주셔서 감사합니다! (예상 표어는 미제출 상태입니다)
                </span>
                <Trophy className="w-5 h-5 text-[#fbe8a6] shrink-0" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
