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
  | 'BEFORE_OPEN'     // ~ 12/31 17:59:59 (오픈 전 대기)
  | 'OPEN'            // 12/31 18:00:00 ~ 23:55:00 (참여 및 실시간 관람)
  | 'CLOSED_WAITING'  // 12/31 23:55:00 ~ 표어 발표 전 (마감 및 관전 전용)
  | 'ANNOUNCED';      // 송구영신예배 공식 표어 발표 및 순위 공개 완료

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
    anonymous: boolean;       // true -> show "[부녀회 성도]", false -> "[부녀회 김은혜]"
    theme: StickerThemeId;
    font: StickerFontId;
    rotation: number;         // subtle -3 to +3 deg
    submittedAt: string;
    hidden?: boolean;         // admin hide toggle
    featured?: boolean;       // admin highlight toggle
  };

  // Mission 2: 신 44년 표어를 맞춰라 (optional, 1-time irreversible)
  motto?: {
    rawText: string;          // <= 35 chars
    normalizedText: string;   // year prefix stripped
    submittedAt: string;
    likes: number;            // 성도 공감 (센스만점 🤣)
    likedByMe?: boolean;
    pastorStarred?: boolean;  // 관리자/강사님 이색표어 추천 별표 ⭐
    specialAwarded?: boolean; // 강사님 특별상 선정 완료 표시 🏅
    calledOnStage?: boolean;  // 강사님 단상 호명 체크 ✓
    absentOnStage?: boolean;  // 현장 불참 처리 (차순위 승계) 🏃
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

export interface AppConfig {
  mode: 'SAMPLE' | 'LIVE';
  phaseMode: 'AUTO' | EventPhase;
  officialMottoYearLabel: string; // Sample: '신 43년', Live: '신 44년'
  officialMottoAnswer: string;    // Sample: '사명완수의 해', Live: '' -> 발표 시 입력
  adminName?: string;             // default '관리자'
  adminPasscode: string;          // default '4344'
  pastorName?: string;            // default '강사님' (강사님 실제 성함으로 변경 가능)
  pastorPasscode: string;         // default '1231' (강사님 휴대폰 뒷자리 4자리 등 설정 가능)
}

export type ActiveRoleView = 'MEMBER' | 'PASTOR' | 'ADMIN' | 'BROADCAST';

export type SampleScenarioId =
  | 'HOME_LAUNCHER'
  | 'SCENARIO_1_BEFORE_OPEN'
  | 'SCENARIO_2_NEW_USER'
  | 'SCENARIO_3_RETURNING_USER'
  | 'SCENARIO_4_UNREGISTERED_BLOCKED'
  | 'SCENARIO_5_RANKING_RESULT'
  | 'SCENARIO_6_PASTOR_AWARD'
  | 'SCENARIO_7_ADMIN_BANNER'
  | 'SCENARIO_8_BROADCAST_PROJECTOR';
