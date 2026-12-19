import type {
  JudgeAccount,
  JudgeScoreSheet,
  TalentAwardComputation,
  TalentCategoryAssignment,
  TalentCategoryAward,
  TalentCategoryId,
  TalentState,
  TalentTeam,
} from './types';

export const GRAND_AWARD_TITLE = '거제 플라잉상';
export const MOTTO_PROPHET_TITLE = '하늘과 통했상';
export const MOTTO_EMPATHY_TITLE = '우리 마음 통했상';

export const TALENT_MIN_SCORE = 15;
export const TALENT_MAX_SCORE = 20;
export const TALENT_SCORE_OPTIONS = [15, 16, 17, 18, 19, 20] as const;

export const TALENT_CATEGORY_AWARDS: TalentCategoryAward[] = [
  {
    id: 'faith',
    title: '말씀이 살아있상',
    criterionLabel: '신앙성 메시지',
    emoji: '✨',
    description: '신앙의 본질과 소망의 메시지가 가장 깊이 전해진 무대',
  },
  {
    id: 'perfection',
    title: '칼군무 칼하모니상',
    criterionLabel: '무대 완성도',
    emoji: '🎯',
    description: '피·땀 어린 연습으로 호흡과 완성도가 가장 완벽했던 무대',
  },
  {
    id: 'emotion',
    title: '눈물샘 주의보상',
    criterionLabel: '감동 · 울림',
    emoji: '🥹',
    description: '진심 어린 표현으로 온 성도의 마음을 뭉클하게 적신 무대',
  },
  {
    id: 'fun',
    title: '배꼽 실종 주의상',
    criterionLabel: '재미 · 호응',
    emoji: '🤣',
    description: '유쾌한 재치와 웃음으로 객석 호응을 폭발시킨 무대',
  },
  {
    id: 'teamwork',
    title: '찰떡궁합 원팀상',
    criterionLabel: '합심 · 하나 됨',
    emoji: '🤝',
    description: '서로 다른 목소리와 몸짓이 가장 아름답게 하나 된 무대',
  },
  {
    id: 'passion',
    title: '열정 풀충전상',
    criterionLabel: '열정 · 도약 에너지',
    emoji: '🔥',
    description: '첫 등장부터 마지막까지 지치지 않는 비상 에너지를 보여준 무대',
  },
];

export function createInitialTalentState(): TalentState {
  // 실제 거제교회 신 43년 시온의 밤 최종 확정 공연 순서 6개 부서
  // ① 유년회 → ② 부녀회(순서교체) → ③ 신학부 → ④ 학생회 → ⑤ 청년회(순서교체) → ⑥ 중진
  const teams: TalentTeam[] = [
    {
      id: 'team-1',
      order: 1,
      department: '유년회',
      teamName: '유년회 (10명 내외)',
      performanceTitle: '수화·율동 — (미정/가제) 나로부터 시작되리',
      active: true,
    },
    {
      id: 'team-2',
      order: 2,
      department: '부녀회',
      teamName: '부녀회 쇼 콰이어 (20명)',
      performanceTitle: "쇼 콰이어(라이브·랩·댄스) — God's Showman (This is Me)",
      active: true,
    },
    {
      id: 'team-3',
      order: 3,
      department: '신학부',
      teamName: '신학부 센터 사명자 (15~18명)',
      performanceTitle: '춤·차력 — 하나된 우리, 승리의 신천지',
      active: true,
    },
    {
      id: 'team-4',
      order: 4,
      department: '학생회',
      teamName: '학생회 (학생20·청년1)',
      performanceTitle: '연극·인터뷰·찬양 — 나 사실 신천지야 (S-POP)',
      active: true,
    },
    {
      id: 'team-5',
      order: 5,
      department: '청년회',
      teamName: '청년회 (약 12명)',
      performanceTitle: '콩트·춤 — 전도냐! 신앙관리냐! (갈등을 넘어 하나로)',
      active: true,
    },
    {
      id: 'team-6',
      order: 6,
      department: '중진 및 교역자',
      teamName: '중진 응원단 (담임강사님 외 10명)',
      performanceTitle: '치어리딩 응원 — 함께 달려간다 (합심 거제)',
      active: true,
    },
    {
      id: 'team-7',
      order: 7,
      department: '장년회',
      teamName: '추가 참가팀 (장년회·자문회 등)',
      performanceTitle: '추가 참가팀 확정 시 방송실 조작창에서 체크 활성화',
      active: false,
    },
  ];

  const judges: JudgeAccount[] = [
    { id: 'judge-1', name: '심사위원1', phoneLast4: '1001', roleLabel: '심사위원장' },
    { id: 'judge-2', name: '심사위원2', phoneLast4: '1002', roleLabel: '심사위원' },
    { id: 'judge-3', name: '심사위원3', phoneLast4: '1003', roleLabel: '심사위원' },
    { id: 'judge-4', name: '심사위원4', phoneLast4: '1004', roleLabel: '심사위원' },
  ];

  const now = new Date().toISOString();
  // Judges 1~3 are pre-confirmed; Judge 4 has scores filled and is ready to press [최종 평가 확정] in demo!
  const scores: Record<string, JudgeScoreSheet> = {
    'judge-1': {
      judgeId: 'judge-1',
      confirmed: true,
      confirmedAt: now,
      updatedAt: now,
      teamScores: {
        'team-1': { faith: 18, perfection: 17, emotion: 19, fun: 19, teamwork: 19, passion: 18 },
        'team-2': { faith: 17, perfection: 19, emotion: 17, fun: 19, teamwork: 18, passion: 20 },
        'team-3': { faith: 19, perfection: 19, emotion: 20, fun: 17, teamwork: 19, passion: 18 },
        'team-4': { faith: 17, perfection: 17, emotion: 18, fun: 20, teamwork: 19, passion: 19 },
        'team-5': { faith: 20, perfection: 20, emotion: 19, fun: 19, teamwork: 20, passion: 20 },
        'team-6': { faith: 19, perfection: 17, emotion: 20, fun: 17, teamwork: 18, passion: 17 },
        'team-7': { faith: 20, perfection: 19, emotion: 18, fun: 17, teamwork: 18, passion: 18 },
      },
    },
    'judge-2': {
      judgeId: 'judge-2',
      confirmed: true,
      confirmedAt: now,
      updatedAt: now,
      teamScores: {
        'team-1': { faith: 17, perfection: 18, emotion: 18, fun: 19, teamwork: 20, passion: 19 },
        'team-2': { faith: 18, perfection: 19, emotion: 17, fun: 18, teamwork: 18, passion: 20 },
        'team-3': { faith: 19, perfection: 20, emotion: 19, fun: 17, teamwork: 19, passion: 18 },
        'team-4': { faith: 18, perfection: 17, emotion: 17, fun: 20, teamwork: 18, passion: 19 },
        'team-5': { faith: 19, perfection: 20, emotion: 20, fun: 19, teamwork: 20, passion: 20 },
        'team-6': { faith: 19, perfection: 18, emotion: 20, fun: 16, teamwork: 18, passion: 18 },
        'team-7': { faith: 20, perfection: 18, emotion: 19, fun: 17, teamwork: 18, passion: 18 },
      },
    },
    'judge-3': {
      judgeId: 'judge-3',
      confirmed: true,
      confirmedAt: now,
      updatedAt: now,
      teamScores: {
        'team-1': { faith: 18, perfection: 17, emotion: 18, fun: 19, teamwork: 20, passion: 18 },
        'team-2': { faith: 17, perfection: 18, emotion: 17, fun: 19, teamwork: 18, passion: 20 },
        'team-3': { faith: 18, perfection: 20, emotion: 19, fun: 17, teamwork: 19, passion: 18 },
        'team-4': { faith: 17, perfection: 18, emotion: 17, fun: 20, teamwork: 18, passion: 19 },
        'team-5': { faith: 20, perfection: 20, emotion: 19, fun: 20, teamwork: 19, passion: 20 },
        'team-6': { faith: 19, perfection: 17, emotion: 20, fun: 17, teamwork: 18, passion: 17 },
        'team-7': { faith: 20, perfection: 18, emotion: 18, fun: 18, teamwork: 18, passion: 18 },
      },
    },
    'judge-4': {
      judgeId: 'judge-4',
      confirmed: false,
      updatedAt: now,
      teamScores: {
        'team-1': { faith: 18, perfection: 18, emotion: 18, fun: 19, teamwork: 20, passion: 18 },
        'team-2': { faith: 17, perfection: 19, emotion: 17, fun: 18, teamwork: 18, passion: 20 },
        'team-3': { faith: 19, perfection: 20, emotion: 19, fun: 17, teamwork: 19, passion: 18 },
        'team-4': { faith: 17, perfection: 17, emotion: 18, fun: 20, teamwork: 18, passion: 19 },
        'team-5': { faith: 20, perfection: 20, emotion: 20, fun: 19, teamwork: 20, passion: 20 },
        'team-6': { faith: 19, perfection: 17, emotion: 20, fun: 17, teamwork: 18, passion: 17 },
        'team-7': { faith: 20, perfection: 18, emotion: 18, fun: 17, teamwork: 18, passion: 18 },
      },
    },
  };

  return {
    teams,
    judges,
    scores,
    votingLocked: false,
    manualCategoryOverrides: {},
  };
}

function clampTalentScore(val: number | undefined): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return TALENT_MIN_SCORE;
  return Math.max(TALENT_MIN_SCORE, Math.min(TALENT_MAX_SCORE, Math.round(val)));
}

function getPermutations(n: number): number[][] {
  const result: number[][] = [];
  const used = new Array(n).fill(false);
  const current: number[] = [];

  function backtrack() {
    if (current.length === n) {
      result.push([...current]);
      return;
    }
    for (let i = 0; i < n; i++) {
      if (!used[i]) {
        used[i] = true;
        current.push(i);
        backtrack();
        current.pop();
        used[i] = false;
      }
    }
  }

  backtrack();
  return result;
}

export function isJudgeSheetComplete(
  sheet: JudgeScoreSheet | undefined,
  activeTeams: TalentTeam[],
  activeCategories: TalentCategoryAward[]
): boolean {
  if (!sheet) return false;
  return activeTeams.every((t) =>
    activeCategories.every((c) => typeof sheet.teamScores[t.id]?.[c.id] === 'number')
  );
}

/**
 * Computes:
 * 1) Overall 1st place -> '거제 플라잉상' (Grand Prize), removed from category pool!
 * 2) Optimal 1-to-1 category award matching across all remaining active teams so EVERY
 *    remaining department wins the exact category award where their relative + absolute score shines most!
 * 3) Finalization flag (all judges confirmed OR admin votingLocked) that unlocks Pastor/MC result button!
 */
export function computeTalentAwards(state: TalentState): TalentAwardComputation {
  const activeTeams = [...state.teams].filter((t) => t.active).sort((a, b) => a.order - b.order);
  const categoryCount = Math.max(
    1,
    Math.min(TALENT_CATEGORY_AWARDS.length, Math.max(1, activeTeams.length - 1))
  );
  const activeCategories = TALENT_CATEGORY_AWARDS.slice(0, categoryCount);

  const submittedSheets = state.judges
    .map((j) => state.scores[j.id])
    .filter((s): s is JudgeScoreSheet => Boolean(s && Object.keys(s.teamScores).length > 0));

  const completedJudgeCount = state.judges.filter((j) =>
    isJudgeSheetComplete(state.scores[j.id], activeTeams, activeCategories)
  ).length;

  const confirmedJudgeCount = state.judges.filter((j) =>
    Boolean(state.scores[j.id]?.confirmed)
  ).length;

  const isEvaluationFinalized = Boolean(
    state.votingLocked || (state.judges.length > 0 && confirmedJudgeCount === state.judges.length)
  );

  if (activeTeams.length === 0) {
    return {
      grandWinner: null,
      categoryAssignments: [],
      allTeamRankings: [],
      completedJudgeCount,
      confirmedJudgeCount,
      totalJudgeCount: state.judges.length,
      isEvaluationFinalized,
    };
  }

  const maxPossible = activeCategories.length * TALENT_MAX_SCORE;

  const teamStats = activeTeams.map((team) => {
    const categoryAvgs = {} as Record<TalentCategoryId, number>;
    for (const cat of TALENT_CATEGORY_AWARDS) {
      if (submittedSheets.length === 0) {
        categoryAvgs[cat.id] = TALENT_MIN_SCORE;
      } else {
        const sum = submittedSheets.reduce(
          (acc, sh) => acc + clampTalentScore(sh.teamScores[team.id]?.[cat.id]),
          0
        );
        categoryAvgs[cat.id] = Number((sum / submittedSheets.length).toFixed(2));
      }
    }

    const totalAvg = Number(
      activeCategories.reduce((acc, cat) => acc + categoryAvgs[cat.id], 0).toFixed(2)
    );
    const score100 = Number(((totalAvg / maxPossible) * 100).toFixed(1));
    const meanCat = totalAvg / activeCategories.length;
    const peakCat = Math.max(...activeCategories.map((c) => categoryAvgs[c.id]));

    return {
      team,
      totalAvg,
      score100,
      meanCat,
      peakCat,
      categoryAvgs,
    };
  });

  const allTeamRankings = [...teamStats].sort((a, b) => {
    if (b.totalAvg !== a.totalAvg) return b.totalAvg - a.totalAvg;
    if (b.peakCat !== a.peakCat) return b.peakCat - a.peakCat;
    return b.categoryAvgs.faith - a.categoryAvgs.faith;
  });

  const topWinnerStat = allTeamRankings[0];
  const grandWinner = {
    team: topWinnerStat.team,
    awardTitle: GRAND_AWARD_TITLE,
    totalAvg: topWinnerStat.totalAvg,
    maxPossible,
    score100: topWinnerStat.score100,
  };

  const remainingStats = allTeamRankings.slice(1, 1 + activeCategories.length);
  const k = remainingStats.length;

  if (k === 0) {
    return {
      grandWinner,
      categoryAssignments: [],
      allTeamRankings,
      completedJudgeCount,
      confirmedJudgeCount,
      totalJudgeCount: state.judges.length,
      isEvaluationFinalized,
    };
  }

  const awardsForRemaining = activeCategories.slice(0, k);
  const perms = getPermutations(k);
  const overrides = state.manualCategoryOverrides ?? {};

  let bestPerm = perms[0];
  let bestWeight = -Infinity;

  for (const perm of perms) {
    let validWithOverrides = true;
    let weight = 0;

    for (let cIdx = 0; cIdx < k; cIdx++) {
      const award = awardsForRemaining[cIdx];
      const tStat = remainingStats[perm[cIdx]];
      const forcedTeamId = overrides[award.id];
      if (forcedTeamId && remainingStats.some((r) => r.team.id === forcedTeamId)) {
        if (tStat.team.id !== forcedTeamId) {
          validWithOverrides = false;
          break;
        }
      }
      const raw = tStat.categoryAvgs[award.id];
      const relativeStrength = raw - tStat.meanCat;
      weight += raw + relativeStrength * 2.4;
    }

    if (validWithOverrides && weight > bestWeight) {
      bestWeight = weight;
      bestPerm = perm;
    }
  }

  const categoryAssignments: TalentCategoryAssignment[] = awardsForRemaining.map((award, cIdx) => {
    const chosen = remainingStats[bestPerm[cIdx]];
    const avg20 = chosen.categoryAvgs[award.id];
    const fitScore100 = Math.min(100, Math.max(82, Math.round((avg20 / TALENT_MAX_SCORE) * 100)));
    return {
      award,
      team: chosen.team,
      categoryAvg20: avg20,
      fitScore100,
      totalAvg120: chosen.totalAvg,
    };
  });

  return {
    grandWinner,
    categoryAssignments,
    allTeamRankings,
    completedJudgeCount,
    confirmedJudgeCount,
    totalJudgeCount: state.judges.length,
    isEvaluationFinalized,
  };
}
