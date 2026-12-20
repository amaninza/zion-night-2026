export type Department =
  | '자문회'
  | '장년회'
  | '부녀회'
  | '청년회'
  | '학생회'
  | '유년회'
  | '신학부'
  | '중진 및 교역자';

export const DEPARTMENTS: Department[] = [
  '자문회',
  '장년회',
  '부녀회',
  '청년회',
  '학생회',
  '유년회',
  '신학부',
  '중진 및 교역자',
];

export type EventPhase =
  | 'BEFORE_OPEN'     // 전날 배포 ~ 12/31 05:59:59 (오픈 카운트다운 대기)
  | 'OPEN'            // 12/31 06:00:00 ~ 23:00:00 (참여 및 실시간 관람 · 마감 디스카운터)
  | 'CLOSED_WAITING'  // 12/31 23:00:00 ~ 표어 발표 전 ('작성이 종료되었습니다' · 관람 전용)
  | 'ANNOUNCED';      // 송구영신예배 공식 표어 채점 완료 (성도 화면은 순위 비공개 유지!)

export type StickerThemeId =
  | 'butter'
  | 'sky-bubble'
  | 'mint'
  | 'peach'
  | 'lavender'
  | 'blossom';

export type StickerFontId =
  | 'gaegu'
  | 'dodum'
  | 'batang'
  | 'melody'
  | 'jua';

export interface ParticipantRecord {
  id: string;                 // normalizedName:phoneLast4
  department: Department;
  name: string;               // display name (e.g., 홍길동, 홍길동A)
  normalizedName: string;
  phoneLast4: string;         // NEVER rendered in public views
  createdAt: string;          // ISO timestamp

  // Mission 1: 올해의 한마디 (optional, 1-time irreversible)
  message?: {
    text: string;             // <= 50 chars
    editedText?: string;      // admin curated text for banner/board
    anonymous: boolean;
    theme: StickerThemeId;
    font: StickerFontId;
    rotation: number;         // subtle -3 to +3 deg
    submittedAt: string;
    hidden?: boolean;         // admin hide toggle
    featured?: boolean;       // admin highlight toggle
  };

  // Mission 2: 신 44년 신천지 표어를 맞춰라 (optional, 1-time irreversible)
  motto?: {
    rawText: string;          // <= 35 chars
    normalizedText: string;   // year prefix stripped
    submittedAt: string;
    likes: number;            // 성도 실시간 공감 득표수 (성도 공감 원픽상 기준!)
    likedByMe?: boolean;
    pastorStarred?: boolean;
    specialAwarded?: boolean;
    calledOnStage?: boolean;  // 단상 호명 체크 ✓
    absentOnStage?: boolean;  // 현장 불참 처리 (후순위 자동 당김) 🏃
  };
}

export interface DisputeRequest {
  id: string;
  targetParticipantId: string;
  department: Department;
  name: string;
  phoneLast4: string;
  reason: string;
  requestedAt: string;
  resolved: boolean;
}

export interface ScoreBreakdown {
  total: number;              // 0 ~ 100
  keywordScore: number;       // 0 ~ 45
  orderScore: number;         // 0 ~ 25
  particleScore: number;      // 0 ~ 15
  spacingScore: number;       // 0 ~ 15
  matchedKeywords: string[];
}

export interface RankedMottoEntry {
  rank: number;               // 동점 시 공동 순위 (1, 2, 2, 4...)
  isTied: boolean;
  participantId: string;
  department: Department;
  name: string;
  mottoText: string;
  submittedAt: string;
  score: ScoreBreakdown;
  likes: number;
  pastorStarred: boolean;
  specialAwarded: boolean;
  calledOnStage: boolean;
  absentOnStage: boolean;
}

export type BannerStyleId = 'concept-a' | 'concept-b' | 'concept-c';

export type BannerAspectId = '500x120' | '600x150' | '400x180' | '16x9';

// =============================================================================
// DUPLICATE LOGIN GUARD & ADMIN IDENTITY VERIFICATION TAKEOVER (기기정보 수집 없음!)
// =============================================================================
export type AccountRoleType = 'MEMBER' | 'JUDGE' | 'MC' | 'PASTOR' | 'ADMIN';

export interface ActiveLoginLease {
  accountKey: string;         // e.g. 'MEMBER:홍길동:1234', 'JUDGE:judge-1', 'ROLE:PASTOR'
  roleType: AccountRoleType;
  displayName: string;
  department?: Department;
  sessionToken: string;       // 익명 난수 세션 토큰 (IP/기기정보 수집 일체 없음)
  loggedInAt: string;
}

export interface LoginTakeoverRequest {
  id: string;
  accountKey: string;
  roleType: AccountRoleType;
  displayName: string;
  department?: Department;
  phoneLast4Masked: string;   // 관리자 본인 대조 확인용
  requesterToken: string;
  requestedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface LoginSecurityState {
  activeLeases: Record<string, ActiveLoginLease>;
  takeoverRequests: LoginTakeoverRequest[];
}

// =============================================================================
// ZION NIGHT TALENT SHOW (장기자랑 심사위원 평가 & 최종확정 & 전원 수상 배정 모델)
// =============================================================================
export type TalentCategoryId =
  | 'faith'
  | 'perfection'
  | 'emotion'
  | 'fun'
  | 'teamwork'
  | 'passion';

export interface TalentCategoryAward {
  id: TalentCategoryId;
  title: string;          // 예: '말씀이 살아있상'
  criterionLabel: string; // 예: '신앙성 메시지'
  emoji: string;
  description: string;
}

export interface TalentTeam {
  id: string;
  order: number;
  department: Department;
  teamName: string;
  performanceTitle: string;
  active: boolean;
}

export interface JudgeAccount {
  id: string;
  name: string;
  phoneLast4: string;
  roleLabel: string;
}

export interface JudgeScoreSheet {
  judgeId: string;
  // teamId -> categoryId -> score (15..20, min 15 enforced!)
  teamScores: Record<string, Partial<Record<TalentCategoryId, number>>>;
  confirmed?: boolean;    // 심사위원 본인이 마지막에 [내 심사 최종 확정] 클릭 시 true (이후 수정 불가!)
  confirmedAt?: string;
  updatedAt: string;
}

export interface TalentCategoryAssignment {
  award: TalentCategoryAward;
  team: TalentTeam;
  categoryAvg20: number; // 15.0 ~ 20.0
  fitScore100: number;   // 75 ~ 100% celebratory display score
  totalAvg120: number;
}

export interface TalentAwardComputation {
  grandWinner: {
    team: TalentTeam;
    awardTitle: string;  // '거제 플라잉상'
    totalAvg: number;    // out of maxPossible (e.g. 120)
    maxPossible: number;
    score100: number;    // 0 ~ 100.0
  } | null;
  categoryAssignments: TalentCategoryAssignment[];
  allTeamRankings: {
    team: TalentTeam;
    totalAvg: number;
    score100: number;
    categoryAvgs: Record<TalentCategoryId, number>;
  }[];
  completedJudgeCount: number;
  confirmedJudgeCount: number;
  totalJudgeCount: number;
  isEvaluationFinalized: boolean; // 전원 최종확정 OR 관리자 마감 시 true -> 강사님·사회자 결과 열람 버튼 활성화!
}

export interface TalentState {
  teams: TalentTeam[];
  judges: JudgeAccount[];
  scores: Record<string, JudgeScoreSheet>;
  votingLocked: boolean; // 강사님 편지 낭독 중 관리자가 [심사 마감] 클릭 시 true
  manualCategoryOverrides?: Partial<Record<TalentCategoryId, string>>; // awardId -> teamId
}

// =============================================================================
// DUAL-MONITOR BROADCAST REMOTE CONTROL STATE (1번 모니터 <-> 2번 모니터 <-> 폰/피클 실시간 연동)
// =============================================================================
export interface CueAudioMeta {
  slotId: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  chunkCount: number;
  updatedAt: number;
  url: string;
}

export interface BroadcastRemoteState {
  cueIndex: number;
  bgmVolume: number;           // 0 ~ 1
  bgmDissolveMuted: boolean;   // true -> 1.8초 스르륵 페이드아웃 음소거!
  awardCutoffCount: number;    // 표어 본상 인원 (1위 하늘과 통했상 ~ N위, 기본 3)
  empathyCutoffCount: number;  // 성도 공감상 인원 (기본 3)
  streamPaused: boolean;
  actionSeq: number;
  actionType?: 'RESCUE_ABSENT' | 'RESET_ABSENT' | 'SIMULATE_LANTERN';
  /** 시온의 밤 확정 배경화면 페이드 덮기 ON/OFF */
  backdropOverlayOn?: boolean;
  /** 현재 1회 재생 중인 식순 음악 슬롯 ID (끝나거나 페이드 중단 시 null) */
  activeAudioSlotId?: string | null;
  audioAction?: 'IDLE' | 'PLAY' | 'FADE_STOP';
  audioActionSeq?: number;
  /** 말할 때 배경음 부드럽게 낮추기(언더베드 28%) ON/OFF */
  audioDucked?: boolean;
  /** 완료 체크된 식순 ID 목록 */
  completedCueIds?: string[];
  /** 원격에서 장기자랑 심사 마감 동기화 */
  talentVotingLocked?: boolean;
  updatedAt: number;
}

export interface AppConfig {
  mode: 'SAMPLE' | 'LIVE';
  phaseMode: 'AUTO' | EventPhase;
  officialMottoYearLabel: string; // '신 44년'
  officialMottoAnswer: string;    // 발표 시 입력
  adminName?: string;
  adminPasscode: string;          // default '4344'
  pastorName?: string;
  pastorPasscode: string;         // default '1231'
  mcName?: string;
  mcPasscode?: string;            // default '2026'
  firebaseDbUrl?: string;         // 실시간 클라우드 연동 URL (설정 시 전 성도 스마트폰 실시간 연동!)
}

export type ActiveRoleView =
  | 'MEMBER'
  | 'PASTOR'
  | 'MC'
  | 'JUDGE'
  | 'ADMIN'
  | 'BROADCAST'
  | 'CONTROL'
  | 'LIVE_BRIEFING';

export type SampleScenarioId =
  | 'HOME_LAUNCHER'
  | 'SCENARIO_LIVE_BRIEFING'
  | 'SCENARIO_REHEARSAL_SUBAPP'
  | 'SCENARIO_1_BEFORE_OPEN'
  | 'SCENARIO_2_NEW_USER'
  | 'SCENARIO_3_RETURNING_USER'
  | 'SCENARIO_4_CLOSED_2300'
  | 'SCENARIO_5_JUDGE_MOBILE'
  | 'SCENARIO_MC_STAGE'
  | 'SCENARIO_6_PASTOR_AWARD'
  | 'SCENARIO_7_CONTROL_DESK'
  | 'SCENARIO_8_BROADCAST_PROJECTOR';
