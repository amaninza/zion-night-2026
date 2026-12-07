import React, { useId, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Lock,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { DEPARTMENT_BADGE_STYLES } from '../lib/styles';
import { GRAND_AWARD_TITLE, TALENT_CATEGORY_AWARDS } from '../lib/talentScoring';
import type { TalentAwardComputation, TalentState } from '../lib/types';

interface TalentEvaluationReportProps {
  talentState: TalentState;
  talentAwards: TalentAwardComputation;
  viewerRoleLabel: string; // '담임강사님' | '사회자'
  largeFont?: boolean;
  defaultExpandedWhenFinalized?: boolean;
}

/**
 * Role-Exclusive Talent Show Evaluation Result & Award Assignment Panel
 * Strictly visible ONLY to Pastor ('담임강사님'), MC ('사회자'), and Admin ('관리자').
 * Activates automatically once all judges press [내 심사 최종 확정] OR Admin locks voting!
 */
export const TalentEvaluationReport: React.FC<TalentEvaluationReportProps> = ({
  talentState,
  talentAwards,
  viewerRoleLabel,
  largeFont = true,
  defaultExpandedWhenFinalized = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultExpandedWhenFinalized);
  const tableCaptionId = useId();

  const {
    isEvaluationFinalized,
    confirmedJudgeCount,
    totalJudgeCount,
    grandWinner,
    categoryAssignments,
    allTeamRankings,
  } = talentAwards;

  const activeCategories = TALENT_CATEGORY_AWARDS.slice(
    0,
    Math.max(1, categoryAssignments.length)
  );

  // Map teamId -> assigned award label for quick matrix highlighting
  const assignedAwardByTeamId = new Map<
    string,
    { kind: 'GRAND' | 'CATEGORY'; title: string; emoji: string; categoryId?: string }
  >();
  if (grandWinner) {
    assignedAwardByTeamId.set(grandWinner.team.id, {
      kind: 'GRAND',
      title: GRAND_AWARD_TITLE,
      emoji: '🏆',
    });
  }
  categoryAssignments.forEach((ca) => {
    assignedAwardByTeamId.set(ca.team.id, {
      kind: 'CATEGORY',
      title: ca.award.title,
      emoji: ca.award.emoji,
      categoryId: ca.award.id,
    });
  });

  // Waiting State (Before all judges press [최종 확정] and before Admin closes voting)
  if (!isEvaluationFinalized) {
    return (
      <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </span>
            <div>
              <span className="text-xs font-black text-slate-500 block">
                {viewerRoleLabel} 전용 열람 · 심사위원 전원 확정 대기 중
              </span>
              <strong className="text-base sm:text-lg font-black text-slate-800">
                시온의 밤 공연 심사평가 순위 · 수상 배정표 (확정 시 버튼 활성화)
              </strong>
            </div>
          </div>

          <button
            type="button"
            disabled
            className="px-5 py-3 rounded-2xl bg-slate-100 text-slate-400 border border-slate-200 font-black text-xs sm:text-sm inline-flex items-center gap-2 cursor-not-allowed"
          >
            <Lock className="w-4 h-4" />
            심사 확정 대기 중 ({confirmedJudgeCount}/{totalJudgeCount}명 완료)
          </button>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {talentState.judges.map((j) => {
            const conf = Boolean(talentState.scores[j.id]?.confirmed);
            return (
              <span
                key={j.id}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                  conf
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {conf ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                {j.name}: {conf ? '최종 확정 완료' : '심사 진행 중'}
              </span>
            );
          })}
        </div>
      </section>
    );
  }

  // ACTIVATED STATE: All judges confirmed OR Admin locked voting!
  return (
    <section className="rounded-3xl border-2 border-[#e5b446] bg-gradient-to-b from-[#fffdf6] to-white p-5 sm:p-6 shadow-lg space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-black">
              <CheckCircle2 className="w-3.5 h-3.5" />
              심사 최종 확정 완료 ({confirmedJudgeCount}/{totalJudgeCount}명 확정)
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#eef3fb] text-[#03317b] text-xs font-extrabold">
              <Lock className="w-3 h-3" /> 강사님 · 사회자 · 관리자만 열람 가능
            </span>
          </div>
          <h2 className="text-lg sm:text-2xl font-black text-[#0b1933]">
            🏆 시온의 밤 공연 심사평가 순위 및 전 부서 수상 배정표
          </h2>
        </div>

        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((v) => !v)}
          className="px-5 py-3.5 rounded-2xl brand-gold-btn font-black text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer shadow-md"
        >
          <Sparkles className="w-4 h-4" />
          <span>{isOpen ? '심사평가 순위표 접기' : '심사평가 순위 · 수상 명단 열기'}</span>
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {isOpen && (
        <div className="space-y-6 pt-2 border-t border-amber-200/70">
          {/* 1) STAGE ANNOUNCEMENT ORDER (부문상 먼저 -> 대상 거제 플라잉상 피날레!) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-black text-base sm:text-lg text-[#03317b] flex items-center gap-1.5">
                <Award className="w-5 h-5 text-amber-600" />
                1. 단상 시상식 호명 순서 (본당 프로젝터 슬라이드 순서와 100% 동일)
              </h3>
              <span className="text-xs font-bold text-slate-500">
                부문상 {categoryAssignments.length}개를 먼저 시상한 뒤, 마지막에 종합 1위 대상을 발표합니다!
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categoryAssignments.map((ca, idx) => {
                const badge = DEPARTMENT_BADGE_STYLES[ca.team.department];
                return (
                  <article
                    key={ca.award.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-2 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#eef3fb] text-[#03317b] text-xs font-black">
                        발표 {idx + 1}순서 · {ca.award.criterionLabel} 최고점
                      </span>
                      <span className="text-xs font-extrabold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-lg">
                        평점 {ca.categoryAvg20.toFixed(1)} / 20점 (적합도 {ca.fitScore100}%)
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                      <strong
                        className={`font-black text-[#0b1933] ${
                          largeFont ? 'text-lg sm:text-xl' : 'text-base'
                        }`}
                      >
                        {ca.award.emoji} {ca.award.title}
                      </strong>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-3 py-0.5 rounded-full text-xs sm:text-sm font-black border ${badge.bg} ${badge.text} ${badge.border}`}
                        >
                          {ca.team.department}
                        </span>
                        <strong className="text-sm sm:text-base font-black text-[#03317b]">
                          {ca.team.teamName}
                        </strong>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 font-semibold truncate">
                      공연: {ca.team.performanceTitle}
                    </p>
                  </article>
                );
              })}
            </div>

            {/* Grand Finale Card: 거제 플라잉상 */}
            {grandWinner && (
              <div className="brand-royal-hero rounded-2xl p-5 text-white flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full brand-gold-badge text-xs font-black">
                    <Trophy className="w-3.5 h-3.5" />
                    마지막 피날레 발표 (발표 {categoryAssignments.length + 1}순서 · 3D 스페셜 트로피)
                  </span>
                  <div
                    className={`font-black pt-1 ${
                      largeFont ? 'text-xl sm:text-3xl' : 'text-lg sm:text-2xl'
                    }`}
                  >
                    🏆 {GRAND_AWARD_TITLE} —{' '}
                    <span className="text-[#fde9a7]">
                      {grandWinner.team.department} ({grandWinner.team.teamName})
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-blue-100 font-semibold">
                    공연: {grandWinner.team.performanceTitle}
                  </p>
                </div>

                <div className="text-right">
                  <strong className="text-2xl sm:text-3xl font-black text-[#fde9a7] tabular-nums">
                    종합 {grandWinner.totalAvg.toFixed(1)} / {grandWinner.maxPossible}점
                  </strong>
                  <span className="block text-xs text-blue-200 font-bold">
                    백분율 {grandWinner.score100}점 · 종합 1위로 부문상 후보에서 자동 분리
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 2) TRANSPARENT SCORE & AWARD SPLIT MATRIX (responsive-table guide!) */}
          <div className="space-y-2.5">
            <div className="space-y-0.5">
              <h3 className="font-black text-base sm:text-lg text-[#0b1933]">
                2. 종합 평가 순위 및 상이 나뉜 원리 상세표
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 font-semibold">
                ① 전체 항목 합산 <strong>종합 1위 부서가 ‘🏆 {GRAND_AWARD_TITLE}’</strong>을 수상하고 부문상 후보에서 빠집니다 → ② 남은 부서들이 각자의 최고 강점 항목(노란 강조 칸)으로 <strong>겹침 없이 1부서 1상씩</strong> 배정됩니다.
              </p>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby={tableCaptionId}
              className="overflow-x-auto max-w-full rounded-2xl border border-slate-200 bg-white shadow-2xs"
            >
              <table className="w-full text-left border-separate border-spacing-0 text-xs sm:text-sm">
                <caption id={tableCaptionId} className="sr-only">
                  시온의 밤 장기자랑 종합 점수 순위 및 부문별 평균 점수 배정표
                </caption>
                <thead className="bg-[#03317b] text-white sticky top-0 z-10">
                  <tr>
                    <th scope="col" className="py-3 px-3 font-black whitespace-nowrap">
                      종합순위
                    </th>
                    <th
                      scope="col"
                      className="py-3 px-3 font-black whitespace-nowrap sticky left-0 bg-[#03317b] z-20"
                    >
                      부서 (팀명)
                    </th>
                    <th scope="col" className="py-3 px-3 font-black whitespace-nowrap text-right">
                      종합평균
                    </th>
                    {activeCategories.map((cat) => (
                      <th
                        key={cat.id}
                        scope="col"
                        className="py-3 px-2.5 font-extrabold whitespace-nowrap text-center"
                      >
                        {cat.emoji} {cat.criterionLabel}
                      </th>
                    ))}
                    <th scope="col" className="py-3 px-3 font-black whitespace-nowrap">
                      최종 확정 수상명
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {allTeamRankings.map((row, rIdx) => {
                    const assigned = assignedAwardByTeamId.get(row.team.id);
                    const isGrand = assigned?.kind === 'GRAND';
                    return (
                      <tr
                        key={row.team.id}
                        className={isGrand ? 'bg-amber-50/90 font-bold' : 'hover:bg-slate-50/80'}
                      >
                        <td className="py-3 px-3 whitespace-nowrap font-black text-[#03317b]">
                          {rIdx === 0 ? '👑 종합 1위' : `종합 ${rIdx + 1}위`}
                        </td>
                        <th
                          scope="row"
                          className={`py-3 px-3 whitespace-nowrap font-black text-[#0b1933] sticky left-0 z-10 ${
                            isGrand ? 'bg-amber-50' : 'bg-white'
                          }`}
                        >
                          {row.team.department}{' '}
                          <span className="text-xs font-semibold text-slate-500">
                            ({row.team.teamName})
                          </span>
                        </th>
                        <td className="py-3 px-3 whitespace-nowrap text-right font-black tabular-nums text-[#0b1933]">
                          {row.totalAvg.toFixed(1)}점
                        </td>
                        {activeCategories.map((cat) => {
                          const val = row.categoryAvgs[cat.id];
                          const isWinningCell = assigned?.categoryId === cat.id;
                          return (
                            <td
                              key={cat.id}
                              className={`py-3 px-2.5 whitespace-nowrap text-center tabular-nums ${
                                isWinningCell
                                  ? 'bg-amber-300/80 text-slate-950 font-black ring-2 ring-inset ring-amber-600'
                                  : isGrand
                                  ? 'text-amber-900/60 line-through'
                                  : 'text-slate-700 font-semibold'
                              }`}
                            >
                              {val.toFixed(1)}
                              {isWinningCell ? ' ★' : ''}
                            </td>
                          );
                        })}
                        <td className="py-3 px-3 whitespace-nowrap">
                          {assigned ? (
                            <span
                              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black ${
                                isGrand
                                  ? 'brand-gold-badge'
                                  : 'bg-[#eef3fb] text-[#03317b] border border-[#03317b]/20'
                              }`}
                            >
                              {assigned.emoji} {assigned.title}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
