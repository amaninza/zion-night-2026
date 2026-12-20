import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Lock,
  LogOut,
  Scale,
  Send,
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
import { ConfirmDialog } from './ConfirmDialog';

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
  onConfirmJudgeFinal: (judgeId: string) => void;
  onExit: () => void;
}

export const JudgePortal: React.FC<JudgePortalProps> = ({
  judge,
  talentState,
  isSampleMode,
  onSelectJudgeInSample,
  onSetScore,
  onConfirmJudgeFinal,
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
  const [confirmFinalModalOpen, setConfirmFinalModalOpen] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const safeTeamIdx = Math.min(selectedTeamIdx, Math.max(0, activeTeams.length - 1));
  const currentTeam = activeTeams[safeTeamIdx];
  const sheet = talentState.scores[judge.id];
  const isMySheetConfirmed = Boolean(sheet?.confirmed);
  const locked = Boolean(talentState.votingLocked || isMySheetConfirmed);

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

  const allTeamsScoredByMe =
    activeTeams.length > 0 && completedTeamCount === activeTeams.length;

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
    <div className="max-w-3xl mx-auto py-4 px-4 pb-36 space-y-4">
      {/* Top Judge Identity & Lock Status Header (ZERO overall rankings ever shown here!) */}
      <header className="brand-royal-hero rounded-3xl p-4 sm:p-5 text-white relative overflow-hidden space-y-2.5">
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full brand-gold-badge text-xs font-black">
              <Scale className="w-3.5 h-3.5" />
              심사위원 채점석
            </span>
            <strong className="text-base sm:text-lg font-black text-white">
              {judge.name.startsWith(judge.roleLabel)
                ? `${judge.name}님`
                : `${judge.roleLabel} · ${judge.name}님`}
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
                {talentState.judges.map((j) => {
                  const conf = Boolean(talentState.scores[j.id]?.confirmed);
                  return (
                    <option key={j.id} value={j.id} className="text-slate-900">
                      {j.name} ({conf ? '확정됨' : '채점중'})
                    </option>
                  );
                })}
              </select>
            )}
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/22 text-xs font-bold text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              로그아웃
            </button>
          </div>
        </div>

        <div className="relative z-20 pr-16 sm:pr-24 space-y-1">
          <h1 className="text-xl sm:text-2xl font-black text-[#fde9a7]">
            『하나 된 마음, 함께 날다』 공연 심사표
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
            모든 공연을 보시며 앞·뒤 팀 점수를 공정하게 조절하신 뒤, 마지막에{' '}
            <strong className="text-white">[내 심사 최종 확정]</strong>을 누르시면 평가가 저장·잠금됩니다. (전체 순위는 강사님·사회자·관리자에게만 공개됩니다)
          </p>
        </div>

        <img
          src={CHEONGRANGI_AWARD_SRC}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 right-2 h-24 sm:h-28 w-auto opacity-90 drop-shadow-xl z-10"
        />
      </header>

      {/* Final Confirmed / Voting Locked Notice vs Live Editable Status */}
      {locked ? (
        <div
          role="status"
          className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-4 flex items-center gap-3 text-emerald-950 shadow-xs"
        >
          <Lock className="w-6 h-6 text-emerald-700 shrink-0" />
          <div>
            <strong className="text-sm sm:text-base font-black block">
              {isMySheetConfirmed
                ? `${judge.name}님의 모든 공연 평가가 최종 확정·저장되었습니다! (수정 불가)`
                : '전체 심사가 마감되어 집계가 완료되었습니다!'}
            </strong>
            <span className="text-xs sm:text-sm text-emerald-800 font-semibold">
              확정된 점수는 담임강사님과 사회자 단상 화면으로 안전하게 전송되었습니다.
            </span>
          </div>
        </div>
      ) : (
        <div className="bg-[#eef4ff] border border-[#03317b]/18 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <span className="font-bold text-[#0b1933]">
            💡 공연이 진행되는 동안에는 앞선 팀으로 돌아가 점수를 조정할 수 있으며, <strong>하단 [내 심사 최종 확정]</strong>을 누르면 즉시 잠깁니다.
          </span>
          <span className="px-3 py-1 rounded-full bg-[#03317b] text-[#fde9a7] font-extrabold text-xs">
            입력 완료 {completedTeamCount} / {activeTeams.length}팀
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
                className={`mwg-tab px-3 py-2 pb-3 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer inline-flex items-center gap-1 ${
                  selected
                    ? 'bg-[#03317b] text-white'
                    : isComplete
                    ? 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                    : 'bg-[#f4f7fc] text-slate-600 hover:bg-[#e7eef9]'
                }`}
              >
                <span>
                  {t.order}. {t.department === '중진 및 교역자' ? '중진' : t.department}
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

      {/* Current Team Performance Header Card (Shows ONLY this judge's own sum for this team, NEVER comparative ranks!) */}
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
                <CheckCircle2 className="w-3.5 h-3.5" /> 이 팀 선택 완료
              </span>
            )}
          </div>

          <div className="px-3.5 py-1.5 rounded-2xl bg-[#011c4a] text-white text-xs sm:text-sm font-black">
            내가 준 점수 <span className="text-[#fde9a7] text-base">{currentTeamSum}</span> / {maxTeamSum}점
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

      {/* =====================================================================
          FINAL CONFIRMATION SUBMISSION CARD (내 심사 최종 확정 -> 앞선 평가 전부 저장·잠금!)
         ===================================================================== */}
      <section className="bento-card-gold p-5 sm:p-6 space-y-3 border-2 border-[#e5b446]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong className="text-base sm:text-lg font-black text-[#0b1933] block">
              {locked
                ? '✅ 모든 공연 평가가 최종 확정되어 잠겼습니다'
                : '📌 마지막 공연까지 점수를 확인하셨나요?'}
            </strong>
            <span className="text-xs sm:text-sm text-slate-600 font-semibold">
              {locked
                ? `최종 확정 완료 (🏆 ${GRAND_AWARD_TITLE} 및 부문상 자동 집계 반영됨)`
                : allTeamsScoredByMe
                ? '모든 팀 채점이 완료되었습니다! 아래 [내 심사 최종 확정하기]를 누르면 앞선 평가가 모두 저장되고 수정이 잠깁니다.'
                : `아직 ${activeTeams.length - completedTeamCount}개 팀에 미선택 항목이 있습니다. 전체 ${activeTeams.length}팀을 모두 선택하면 최종 확정 버튼이 열립니다.`}
            </span>
          </div>
        </div>

        {!locked && (
          <button
            type="button"
            disabled={!allTeamsScoredByMe}
            onClick={() => setConfirmFinalModalOpen(true)}
            className={`w-full py-4 px-6 rounded-2xl font-black text-base sm:text-lg inline-flex items-center justify-center gap-2 transition ${
              allTeamsScoredByMe
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg cursor-pointer'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Send className="w-5 h-5" />
            <span>내 심사 최종 확정하기 (확정 후 수정 불가)</span>
          </button>
        )}
      </section>

      {/* Slim Safe-Area Sticky Bottom Prev/Next Team Navigation Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 px-3 pb-3 pt-1 pointer-events-none">
        <div className="pointer-events-auto max-w-3xl mx-auto bg-white/95 backdrop-blur-md border border-[#03317b]/20 rounded-2xl px-2.5 py-2 shadow-xl flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={safeTeamIdx === 0}
            onClick={() => setSelectedTeamIdx((i) => Math.max(0, i - 1))}
            className="px-3.5 py-2 rounded-xl bg-[#f2f5fb] hover:bg-[#e4ebf8] disabled:opacity-40 text-xs sm:text-sm font-extrabold text-[#0b1933] inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            이전 팀
          </button>

          <div className="text-center min-w-0">
            <span className="text-xs sm:text-sm font-black text-[#03317b] block truncate">
              {currentTeam.order}/{activeTeams.length} · {currentTeam.department}
            </span>
            <span className="text-[11px] font-bold text-slate-500">
              {locked
                ? '🔒 최종 확정 완료'
                : `입력 완료 ${completedTeamCount}/${activeTeams.length}팀`}
            </span>
          </div>

          <button
            type="button"
            disabled={safeTeamIdx >= activeTeams.length - 1}
            onClick={() => setSelectedTeamIdx((i) => Math.min(activeTeams.length - 1, i + 1))}
            className="px-3.5 py-2 rounded-xl brand-royal-btn disabled:opacity-40 text-xs sm:text-sm font-extrabold text-white inline-flex items-center gap-1 cursor-pointer"
          >
            다음 팀
            <ArrowRight className="w-4 h-4 text-[#fde9a7]" />
          </button>
        </div>
      </div>

      {/* 2nd Irreversible Confirmation Dialog for Judge Final Submission */}
      <ConfirmDialog
        open={confirmFinalModalOpen}
        title={'모든 공연팀 평가를\n최종 확정하시겠습니까?'}
        warningText="최종 확정을 누르시면 앞서 입력하신 1번 팀부터 마지막 팀까지의 점수가 일괄 저장되며, 이후에는 점수를 다시 수정할 수 없습니다."
        previewLabel={`${judge.name}님이 부여한 팀별 합계 확인`}
        previewContent={
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {activeTeams.map((t) => {
              const sum = activeCategories.reduce(
                (acc, c) => acc + (sheet?.teamScores[t.id]?.[c.id] ?? TALENT_MIN_SCORE),
                0
              );
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-bold"
                >
                  <span className="text-slate-700">
                    {t.order}. {t.department}
                  </span>
                  <strong className="text-[#03317b]">{sum}점</strong>
                </div>
              );
            })}
          </div>
        }
        subNotice="전원 확정 시 담임강사님 및 사회자 단상 화면의 [심사평가 순위 열람] 버튼이 자동 활성화됩니다."
        cancelLabel="한 번 더 점검하기"
        confirmLabel="최종 확정 및 잠금"
        onCancel={() => setConfirmFinalModalOpen(false)}
        onConfirm={() => {
          setConfirmFinalModalOpen(false);
          onConfirmJudgeFinal(judge.id);
        }}
      />
    </div>
  );
};
