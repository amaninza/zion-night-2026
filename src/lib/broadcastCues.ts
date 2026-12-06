import {
  GRAND_AWARD_TITLE,
  MOTTO_EMPATHY_TITLE,
  MOTTO_PROPHET_TITLE,
} from './talentScoring';
import type {
  RankedMottoEntry,
  TalentAwardComputation,
} from './types';

export type CueItem =
  | { type: 'PRE_OPEN_WAITING'; label: string; previewSummary: string }
  | { type: 'OPENING_WALLPAPER'; label: string; previewSummary: string }
  | { type: 'LANTERN_WALL'; label: string; previewSummary: string }
  | { type: 'TALENT_INTRO_VIDEO'; label: string; previewSummary: string }
  | { type: 'TALENT_CATEGORY_WINNER'; catIdx: number; label: string; previewSummary: string }
  | { type: 'TALENT_GRAND_WINNER'; label: string; previewSummary: string }
  | { type: 'AWARD_INTRO_VIDEO'; label: string; previewSummary: string }
  | { type: 'AWARD_STANDBY'; label: string; previewSummary: string }
  | { type: 'AWARD_WINNER'; winnerIdx: number; label: string; previewSummary: string }
  | { type: 'RACE_STANDBY'; label: string; previewSummary: string }
  | { type: 'RACE_LIVE'; label: string; previewSummary: string }
  | { type: 'RACE_SPOTLIGHT'; spotIdx: number; label: string; previewSummary: string }
  | { type: 'GRAND_ENDING'; label: string; previewSummary: string };

export const DEFAULT_LANTERN_WALL_CUE_INDEX = 2;

/**
 * Computes eligible Main Motto winners (forward order: 1위 예언자상 -> 2위 -> 3위)
 * and eligible Congregation Empathy winners ('성도 공감 원픽상', 100% likes DESC, excluding Main winners)
 * so both Projector and Control Desk stay 100% identical!
 */
export function computeLiveMottoPools(
  rankedEntries: RankedMottoEntry[],
  extraAbsentIds: ReadonlySet<string>,
  awardCutoffCount: number
) {
  const eligibleMain = rankedEntries.filter(
    (e) => !e.absentOnStage && !extraAbsentIds.has(e.participantId)
  );
  const activeMainWinners = eligibleMain.slice(
    0,
    Math.min(awardCutoffCount, eligibleMain.length)
  );
  const mainWinnerIdSet = new Set(activeMainWinners.map((w) => w.participantId));

  // Empathy pool: strictly sorted by congregation likes DESC, excluding confirmed Main Motto winners!
  const eligibleEmpathy = rankedEntries
    .filter(
      (e) =>
        !e.absentOnStage &&
        !extraAbsentIds.has(e.participantId) &&
        !mainWinnerIdSet.has(e.participantId)
    )
    .sort(
      (a, b) =>
        b.likes - a.likes ||
        b.score.total - a.score.total ||
        new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
    );

  return {
    eligibleMain,
    activeMainWinners,
    eligibleEmpathy,
  };
}

export function buildBroadcastCueDeck(params: {
  yearLabel: string;
  officialAnswer: string;
  talentAwards: TalentAwardComputation;
  eligibleMain: RankedMottoEntry[];
  eligibleEmpathy: RankedMottoEntry[];
  awardCutoffCount: number;
  empathyCutoffCount: number;
}): CueItem[] {
  const {
    yearLabel,
    officialAnswer,
    talentAwards,
    eligibleMain,
    eligibleEmpathy,
    awardCutoffCount,
    empathyCutoffCount,
  } = params;

  const cues: CueItem[] = [
    {
      type: 'PRE_OPEN_WAITING',
      label: '06:00 오픈 전 카운트다운 대기화면',
      previewSummary: '전날 링크 배포 ~ 12/31 06:00 오픈 카운트다운 + 사전 QR',
    },
    {
      type: 'OPENING_WALLPAPER',
      label: '06:00 오픈 배경 · QR · 23:00 마감 타이머',
      previewSummary: '실시간 참여 성도 수 + QR 스캔 안내 + 23:00 마감 디스카운터',
    },
    {
      type: 'LANTERN_WALL',
      label: '실시간 한마디 등불월 (본당 기본 송출)',
      previewSummary: '성도 한마디 3열 파노라마 + 신규 도착 등불 스포트라이트',
    },
    {
      type: 'TALENT_INTRO_VIDEO',
      label: '🎬 장기자랑 시상 13초 오프닝 영상',
      previewSummary: `『하나 된 마음, 함께 날다』 + ${GRAND_AWARD_TITLE} 3D 트로피 실루엣 티저`,
    },
  ];

  // 1) Talent Show Category Awards FIRST (keeps suspense for Grand Prize '거제 플라잉상'!)
  talentAwards.categoryAssignments.forEach((assign, idx) => {
    cues.push({
      type: 'TALENT_CATEGORY_WINNER',
      catIdx: idx,
      label: `공연 부문상 ${idx + 1}: ${assign.award.emoji} ${assign.award.title}`,
      previewSummary: `${assign.team.department} (${assign.team.teamName}) · 부문 평점 ${assign.categoryAvg20.toFixed(1)}/20점`,
    });
  });

  // 2) Talent Show Overall 1st Grand Finale: '거제 플라잉상'
  if (talentAwards.grandWinner) {
    const gw = talentAwards.grandWinner;
    cues.push({
      type: 'TALENT_GRAND_WINNER',
      label: `🏆 공연 대상: ${GRAND_AWARD_TITLE} 대공개!`,
      previewSummary: `${gw.team.department} (${gw.team.teamName}) · 종합 ${gw.totalAvg.toFixed(1)}/${gw.maxPossible}점`,
    });
  }

  // 3) Motto Award Opening & Official Motto Reveal
  cues.push({
    type: 'AWARD_INTRO_VIDEO',
    label: '🎬 신천지 표어 시상 10초 오프닝 영상',
    previewSummary: `${yearLabel} 신천지 표어 시상식 오프닝 모션그래픽`,
  });

  cues.push({
    type: 'AWARD_STANDBY',
    label: `${yearLabel} 신천지 공식 표어 대공개`,
    previewSummary: `공식 표어 “${officialAnswer || '미입력'}” 선언 화면`,
  });

  // 4) Forward Reveal Order: 1위 🔮 예언자상 -> 2위 -> 3위 (so absentees shift subsequent ranks forward!)
  const mainCount = Math.min(awardCutoffCount, Math.max(1, eligibleMain.length));
  for (let slotIdx = 0; slotIdx < mainCount; slotIdx++) {
    const w = eligibleMain[slotIdx];
    const slotTitle =
      slotIdx === 0
        ? `🔮 1위 ${MOTTO_PROPHET_TITLE}`
        : `본상 ${slotIdx + 1}위`;
    cues.push({
      type: 'AWARD_WINNER',
      winnerIdx: slotIdx,
      label: `${slotTitle} 추첨·발표`,
      previewSummary: w
        ? `${w.department} ${w.name} 성도님 (${w.score.total}점) — “${w.mottoText}”`
        : '수상 후보 집계 대기',
    });
  }

  // 5) 100% Congregation Empathy Award: '성도 공감 원픽상'
  cues.push({
    type: 'RACE_STANDBY',
    label: `💓 ${MOTTO_EMPATHY_TITLE} 타이틀`,
    previewSummary: '성도 실시간 공감(❤️) 100% 순위 시상 오프닝',
  });

  cues.push({
    type: 'RACE_LIVE',
    label: `💓 ${MOTTO_EMPATHY_TITLE} 득표 레이스`,
    previewSummary: '0% → 100% 성도 공감 득표수 실시간 랭킹 레이스',
  });

  const spotCount = Math.min(empathyCutoffCount, eligibleEmpathy.length);
  for (let s = 0; s < spotCount; s++) {
    const emp = eligibleEmpathy[s];
    cues.push({
      type: 'RACE_SPOTLIGHT',
      spotIdx: s,
      label: `💓 ${MOTTO_EMPATHY_TITLE} TOP ${s + 1}`,
      previewSummary: emp
        ? `${emp.department} ${emp.name} 성도님 (공감 ${emp.likes}표) — “${emp.mottoText}”`
        : '공감 수상자 대기',
    });
  }

  // 6) Monumental Grand Ending (No fireworks, '함께 달려간다' BGM)
  cues.push({
    type: 'GRAND_ENDING',
    label: `✨ ${yearLabel} 신천지 공식 표어 엔딩`,
    previewSummary: `“${officialAnswer || '사명완수의 해'}” 피날레 + 함께 달려간다 BGM`,
  });

  return cues;
}
