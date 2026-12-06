import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Lock,
  LogOut,
  Scale,
  Sparkles,
} from 'lucide-react';
import { CHEONGRANGI_AWARD_SRC } from '../lib/mascots';
import { DEPARTMENT_BADGE_STYLES } from '../lib/styles';
import {
  GRAND_AWARD_TITLE,
  TALENT_CATEGORY_AWARDS,
  TALENT_MAX_SCORE,
  TALENT_MIN_SCORE,
  TALENT_SCORE_OPTIONS,
} from '../lib/talentScoring';
import type {
  JudgeAccount,
  TalentCategoryId,
  TalentState,
} from '../lib/types';

interface JudgePortalProps {
  judge: JudgeAccount;
  talentState: TalentState;
  isSampleMode: boolean;
  onSelectJudgeInSample?: (judge: JudgeAccount) => void;
  onSetScore: (
    judgeId: string,
    teamId: string,
    categoryId: TalentCategoryId,
    score: number
  ) => void;
  onExit: () => void;
}

export const JudgePortal: React.FC<JudgePortalProps> = ({
  judge,
  talentState,
  isSampleMode,
  onSelectJudgeInSample,
  onSetScore,
  onExit,
}) => {
  const activeTeams = useMemo(
    () => [...talentState.teams].filter((t) => t.active).sort((a, b) => a.order - b.order),
    [talentState.teams]
  );

  const categoryCount = Math.max(
    1,
    Math.min(TALENT_CATEGORY_AWARDS.length, Math.max(1, activeTeams.length - 1))
  );
  const activeCategories = useMemo(
    () => TALENT_CATEGORY_AWARDS.slice(0, categoryCount),
    [categoryCount]
  );

  const [selectedTeamIdx, setSelectedTeamIdx] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const safeTeamIdx = Math.min(selectedTeamIdx, Math.max(0, activeTeams.length - 1));
  const currentTeam = activeTeams[safeTeamIdx];
  const sheet = talentState.scores[judge.id];
  const locked = talentState.votingLocked;

  // Keep active tab scrolled into view inside single-row horizontal tablist (modern-web-guidance: tabs)
  useEffect(() => {
    const btn = tabRefs.current[safeTeamIdx];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [safeTeamIdx]);

  const completedTeamCount = useMemo(() => {
    return activeTeams.filter((t) =>
      activeCategories.every((c) => typeof sheet?.teamScores[t.id]?.[c.id] === 'number')
    ).length;
  }, [activeTeams, activeCategories, sheet]);

  if (!currentTeam) {
    return (
      <div className="max-w-xl mx-auto p-6 text-center space-y-4">
        <p className="font-bold text-slate-600">등록된 장기자랑 공연팀이 없습니다.</p>
        <button
          type="button"
          onClick={onExit}
          className="px-5 py-3 rounded-2xl brand-royal-btn font-extrabold cursor-pointer"
        >
          돌아가기
        </button>
      </div>
    );
  }

  const currentTeamScores = sheet?.teamScores[currentTeam.id] ?? {};
  const filledCatsForCurrent = activeCategories.filter(
    (c) => typeof currentTeamScores[c.id] === 'number'
  ).length;
  const currentTeamSum = activeCategories.reduce(
    (acc, c) => acc + (currentTeamScores[c.id] ?? TALENT_MIN_SCORE),
    0
  );
  const maxTeamSum = activeCategories.length * TALENT_MAX_SCORE;
  const deptBadge = DEPARTMENT_BADGE_STYLES[currentTeam.department];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (safeTeamIdx + 1) % activeTeams.length;
      setSelectedTeamIdx(next);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (safeTeamIdx - 1 + activeTeams.length) % activeTeams.length;
      setSelectedTeamIdx(prev);
      tabRefs.current[prev]?.focus();
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-4 px-4 pb-28 space-y-4">
      {/* Top Judge Identity & Lock Status Header */}
      <header className="brand-royal-hero rounded-3xl p-5 sm:p-6 text-white relative overflow-hidden space-y-3">
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full brand-gold-badge text-xs font-black">
              <Scale className="w-3.5 h-3.5" />
              시온의 밤 심사위원 전용 채점석
            </span>
            <strong className="text-base sm:text-lg font-black text-white">
              {judge.roleLabel} · {judge.name}님
            </strong>
          </div>

          <div className="flex items-center gap-2">
            {isSampleMode && onSelectJudgeInSample && (
              <select
                aria-label="시연용 심사위원 전환"
                value={judge.id}
                onChange={(e) => {
                  const found = talentState.judges.find((j) => j.id === e.target.value);
                  if (found) onSelectJudgeInSample(found);
                }}
                className="rounded-xl bg-white/15 border border-[#fde9a7]/40 text-xs font-extrabold text-[#fde9a7] px-2.5 py-1.5"
              >
                {talentState.judges.map((j) => (
                  <option key={j.id} value={j.id} className="text-slate-900">
                    {j.name} ({j.phoneLast4})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/22 text-xs font-bold text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              나가기
            </button>
          </div>
        </div>

        <div className="relative z-20 pr-16 sm:pr-24 space-y-1">
          <h1 className="text-xl sm:text-2xl font-black text-[#fde9a7]">
            『하나 된 마음, 함께 날다』 공연 심사표
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
            종합 최고점 1위 팀에게 <strong className="text-white">🏆 {GRAND_AWARD_TITLE}</strong>이 수여되며, 나머지 모든 팀에게도 각 항목 최고 적합도의 부문상이 골고루 수여됩니다!
          </p>
        </div>

        <img
          src={CHEONGRANGI_AWARD_SRC}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 right-2 h-24 sm:h-28 w-auto opacity-90 drop-shadow-xl z-10"
        />
      </header>

      {/* Voting Locked Notice vs Live Editable Status */}
      {locked ? (
        <div
          role="status"
          className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 flex items-center gap-3 text-rose-950 shadow-xs"
        >
          <Lock className="w-6 h-6 text-rose-600 shrink-0" />
          <div>
            <strong className="text-sm sm:text-base font-black block">
              심사가 최종 마감되어 집계가 완료되었습니다!
            </strong>
            <span className="text-xs sm:text-sm text-rose-800 font-semibold">
              담임강사님 편지 낭독 후 본당 프로젝터 화면에서 영광의 수상 부서가 발표됩니다.
            </span>
          </div>
        </div>
      ) : (
        <div className="bg-[#eef4ff] border border-[#03317b]/18 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <span className="font-bold text-[#0b1933]">
            💡 강사님 편지 낭독 중 <strong>관리자 마감 전까지</strong> 이전 팀 점수도 자유롭게 넘기며 수정하실 수 있습니다.
          </span>
          <span className="px-3 py-1 rounded-full bg-[#03317b] text-[#fde9a7] font-extrabold text-xs">
            채점 완료 {completedTeamCount} / {activeTeams.length}팀
          </span>
        </div>
      )}

      {/* Single-Row Horizontal Scrollable Team Tablist (modern-web-guidance: tabs) */}
      <div className="bg-white rounded-2xl p-2 border border-slate-200 shadow-2xs">
        <div
          role="tablist"
          aria-label="장기자랑 공연팀 순서 선택"
          onKeyDown={handleTabKeyDown}
          className="mwg-tablist"
        >
          {activeTeams.map((t, idx) => {
            const selected = idx === safeTeamIdx;
            const tScores = sheet?.teamScores[t.id] ?? {};
            const isComplete = activeCategories.every(
              (c) => typeof tScores[c.id] === 'number'
            );

            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setSelectedTeamIdx(idx)}
                className={`mwg-tab px-3.5 py-2.5 pb-3.5 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  selected
                    ? 'bg-[#03317b] text-white'
                    : isComplete
                    ? 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                    : 'bg-[#f4f7fc] text-slate-600 hover:bg-[#e7eef9]'
                }`}
              >
                <span>
                  {t.order}순서 · {t.department}
                </span>
                {isComplete && (
                  <Check
                    className={`w-3.5 h-3.5 ${selected ? 'text-[#fde9a7]' : 'text-emerald-600'}`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Current Team Performance Header Card */}
      <section className="bento-card-gold p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-full bg-[#03317b] text-[#fde9a7] text-xs font-black">
              공연 {currentTeam.order}팀
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold border ${deptBadge.bg} ${deptBadge.text} ${deptBadge.border}`}
            >
              {currentTeam.department}
            </span>
            {filledCatsForCurrent === activeCategories.length && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                <CheckCircle2 className="w-3.5 h-3.5" /> 이 팀 채점 완료
              </span>
            )}
          </div>

          <div className="px-3.5 py-1.5 rounded-2xl bg-[#011c4a] text-white text-xs sm:text-sm font-black">
            현재 합계 <span className="text-[#fde9a7] text-base">{currentTeamSum}</span> / {maxTeamSum}점
          </div>
        </div>

        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#0b1933]">
            {currentTeam.teamName}
          </h2>
          <p className="text-sm sm:text-base font-bold text-slate-600 mt-0.5">
            🎵 {currentTeam.performanceTitle}
          </p>
        </div>
      </section>

      {/* 1-Tap Category Award Score Cards (15 ~ 20점, Minimum 15점 Enforced!) */}
      <div className="space-y-3.5">
        {activeCategories.map((award, cIdx) => {
          const selectedScore = currentTeamScores[award.id];
          return (
            <section
              key={award.id}
              aria-labelledby={`cat-heading-${award.id}`}
              className={`bento-card p-4 sm:p-5 space-y-3 transition ${
                typeof selectedScore === 'number'
                  ? 'ring-1 ring-[#03317b]/25'
                  : 'border-amber-300/80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#eef3fb] text-[#03317b] text-xs font-black">
                      항목 {cIdx + 1} · {award.criterionLabel}
                    </span>
                    <h3
                      id={`cat-heading-${award.id}`}
                      className="text-base sm:text-lg font-black text-[#0b1933] flex items-center gap-1"
                    >
                      <span aria-hidden="true">{award.emoji}</span>
                      <span>{award.title}</span>
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">{award.description}</p>
                </div>

                <span
                  className={`px-3 py-1 rounded-xl text-xs sm:text-sm font-black shrink-0 ${
                    typeof selectedScore === 'number'
                      ? 'brand-gold-badge'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {typeof selectedScore === 'number' ? `${selectedScore}점 선택됨` : '점수 터치'}
                </span>
              </div>

              {/* 6 One-Tap Score Buttons: 15점 ~ 20점 (min 48px touch target, accessible name includes visible label) */}
              <div
                role="group"
                aria-label={`${award.title} 점수 선택 (최하 15점 ~ 최고 20점)`}
                className="grid grid-cols-6 gap-1.5 sm:gap-2"
              >
                {TALENT_SCORE_OPTIONS.map((scoreVal) => {
                  const isSelected = selectedScore === scoreVal;
                  return (
                    <button
                      key={scoreVal}
                      type="button"
                      disabled={locked}
                      aria-pressed={isSelected}
                      aria-label={`${award.title} ${scoreVal}점`}
                      onClick={() => onSetScore(judge.id, currentTeam.id, award.id, scoreVal)}
                      className={`py-3 rounded-xl font-black text-sm sm:text-base border transition ${
                        locked
                          ? isSelected
                            ? 'bg-[#03317b] text-[#fde9a7] border-[#03317b] opacity-90 cursor-default'
                            : 'bg-slate-100 text-slate-400 border-slate-200 cursor-default'
                          : isSelected
                          ? 'brand-royal-btn text-[#fde9a7] border-[#03317b] scale-[1.03] shadow-md cursor-pointer'
                          : 'bg-[#f4f7fc] hover:bg-[#e5eefc] text-[#0b1933] border-slate-200/80 cursor-pointer'
                      }`}
                    >
                      {scoreVal}점
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Quick One-Tap Fill Helper if Judge hasn't tapped remaining defaults */}
      {!locked && filledCatsForCurrent < activeCategories.length && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              activeCategories.forEach((cat) => {
                if (typeof currentTeamScores[cat.id] !== 'number') {
                  onSetScore(judge.id, currentTeam.id, cat.id, 18);
                }
              });
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-extrabold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            미선택 항목 기본 18점으로 빠르게 채우기
          </button>
        </div>
      )}

      {/* Safe-Area Sticky Bottom Prev/Next Team Navigation Bar */}
      <div className="safe-bottom-bar z-30 pt-2">
        <div className="max-w-3xl mx-auto bg-white/95 backdrop-blur-md border-2 border-[#03317b]/15 rounded-2xl p-2.5 shadow-xl flex items-center justify-between gap-2.5">
          <button
            type="button"
            disabled={safeTeamIdx === 0}
            onClick={() => setSelectedTeamIdx((i) => Math.max(0, i - 1))}
            className="px-4 py-3 rounded-xl bg-[#f2f5fb] hover:bg-[#e4ebf8] disabled:opacity-40 text-xs sm:text-sm font-extrabold text-[#0b1933] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            이전 팀
          </button>

          <div className="text-center min-w-0">
            <span className="text-xs sm:text-sm font-black text-[#03317b] block truncate">
              {currentTeam.order}/{activeTeams.length} · {currentTeam.department}
            </span>
            <span className="text-[11px] font-bold text-slate-500 flex items-center justify-center gap-1">
              <Award className="w-3 h-3 text-amber-600" />
              전체 {completedTeamCount}/{activeTeams.length}팀 채점 완료
            </span>
          </div>

          <button
            type="button"
            disabled={safeTeamIdx >= activeTeams.length - 1}
            onClick={() => setSelectedTeamIdx((i) => Math.min(activeTeams.length - 1, i + 1))}
            className="px-4 py-3 rounded-xl brand-royal-btn disabled:opacity-40 text-xs sm:text-sm font-extrabold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            다음 팀
            <ArrowRight className="w-4 h-4 text-[#fde9a7]" />
          </button>
        </div>
      </div>
    </div>
  );
};
