import React from 'react';
import {
  ArrowUpRight,
  Award,
  Clock,
  FileCheck2,
  Image as ImageIcon,
  QrCode,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Tv,
  UserPlus,
} from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_PEEK_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import type { SampleScenarioId } from '../lib/types';

interface DemoScenarioLauncherProps {
  participantCount: number;
  officialAnswer: string;
  onSelectScenario: (scenario: SampleScenarioId) => void;
  onResetAllSampleData: () => void;
  onOpenQr: () => void;
}

export const DemoScenarioLauncher: React.FC<DemoScenarioLauncherProps> = ({
  participantCount,
  officialAnswer,
  onSelectScenario,
  onResetAllSampleData,
  onOpenQr,
}) => {
  const scenarios: {
    id: SampleScenarioId;
    num: string;
    phaseTag: string;
    title: string;
    desc: string;
    sampleAccount?: string;
    icon: React.ReactNode;
    highlight?: 'GOLD' | 'ROYAL';
    spanWide?: boolean;
  }[] = [
    {
      id: 'SCENARIO_2_NEW_USER',
      num: '01',
      phaseTag: '18:00 ~ 23:55 참여 오픈',
      title: '신규 성도 직접 입력 · 2차 확정창 체험',
      desc: '원터치 소속 칩 선택 후 한마디 등불과 예상 표어를 작성하고, 수정 불가 2차 경고 모달을 경험합니다.',
      sampleAccount: '자동 입력 · 청년회 김신규 (5555)',
      icon: <UserPlus className="w-5 h-5" />,
      highlight: 'GOLD',
      spanWide: true,
    },
    {
      id: 'SCENARIO_1_BEFORE_OPEN',
      num: '02',
      phaseTag: '18:00 이전 접속 · 실시간 시계',
      title: '오픈 전 대기 포스터 화면 (현재 시각 표시)',
      desc: '저녁 6시 오픈 전 접속한 성도님께 보여지는 청랑이·청순이 대기 화면과 실시간 현재 시각 시계입니다.',
      icon: <Clock className="w-5 h-5" />,
    },
    {
      id: 'SCENARIO_3_RETURNING_USER',
      num: '03',
      phaseTag: '중복 제출 차단 검증',
      title: '기제출 성도 재접속 (홍길동)',
      desc: '이미 제출한 성도가 다시 들어왔을 때 본인 기록 확인 및 별빛·풍등 캔버스로 연결됩니다.',
      sampleAccount: '자동 로그인 · 장년회 홍길동 (1234)',
      icon: <FileCheck2 className="w-5 h-5" />,
    },
    {
      id: 'SCENARIO_4_UNREGISTERED_BLOCKED',
      num: '04',
      phaseTag: '23:55 마감 후 접근제어',
      title: '미참여자 마감 후 열람 차단',
      desc: '참여 시간 내에 기록을 남기지 않은 인원이 마감 후 조회를 시도할 때 차단되는 보안 화면입니다.',
      sampleAccount: '자동 입력 · 장년회 박미참 (9999)',
      icon: <ShieldAlert className="w-5 h-5" />,
    },
    {
      id: 'SCENARIO_5_RANKING_RESULT',
      num: '05',
      phaseTag: '표어 발표 직후 성도 화면',
      title: 'Top 3 포디움 순위표 & 내 순위 고정 바',
      desc: `‘${officialAnswer}’ 기준 정밀 채점(띄어쓰기·어순 반영) 순위표와 하단 플로팅 내 순위 고정 독을 확인합니다.`,
      sampleAccount: '자동 로그인 · 청년회 이요한 (0124)',
      icon: <Trophy className="w-5 h-5" />,
      highlight: 'ROYAL',
    },
    {
      id: 'SCENARIO_6_PASTOR_AWARD',
      num: '06',
      phaseTag: '담임강사님 단상 전용 · 대외비 코너 포함',
      title: '단상 시상 호명 & 깜짝 센스 표어 선정 뷰',
      desc: '단상용 큰 글씨 순위 카드와 (성도 사전 비공개 대외비) 재치·엉뚱한 표어를 직접 골라 시상하는 전용 화면입니다.',
      sampleAccount: '단상 시상 모드 즉시 진입',
      icon: <Award className="w-5 h-5" />,
      highlight: 'GOLD',
    },
    {
      id: 'SCENARIO_7_ADMIN_BANNER',
      num: '07',
      phaseTag: '관리자 전용 스튜디오',
      title: '한마디 검수 · 성전 본당 대형 현수막 생성기',
      desc: '메시지 오타 교정 및 노출 선별 후 청랑이·청순이가 담긴 별빛·풍등 현수막을 벡터(SVG)·고해상도 PNG로 추출합니다.',
      sampleAccount: '관리자 전용 모드 즉시 진입',
      icon: <ImageIcon className="w-5 h-5" />,
    },
    {
      id: 'SCENARIO_8_BROADCAST_PROJECTOR',
      num: '08',
      phaseTag: '방송실 컴퓨터 · 프로젝터 전용 (BGM 자동연동 · ← → 조작)',
      title: '본당 스크린 송출 연출 (대기화면 · BGM · 10초 오프닝 · 5초 등불큐 · 랭킹 레이스 · 표어 엔딩)',
      desc: '‘함께 달려간다’ 반복 BGM → 10초 시상식 오프닝 팡파르 → 잔잔한 시상 배경음악까지 큐별로 자동 전환! ① 대기화면(현재시각) → ② 오픈 QR → ③ 5초 등불큐 → ④ 시상식 → ⑤ 랭킹 레이스 → ⑥ 공식 표어 엔딩!',
      sampleAccount: '16:9 프로젝터 송출 스튜디오 열기 (F: 전체화면 · M: 음악토글)',
      icon: <Tv className="w-5 h-5" />,
      highlight: 'GOLD',
      spanWide: true,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-5 sm:py-8 px-4 space-y-7">
      {/* Editorial Year-End Hero Stage with Large Left/Right Upper-Body Character Bleed */}
      <section className="brand-royal-hero rounded-[2rem] relative overflow-hidden text-white pt-6 pb-32 sm:py-10 px-5 sm:px-10">
        {/* Top Utility Pill Row */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 mb-6 sm:mb-8">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full brand-gold-badge font-extrabold text-xs tracking-tight">
            <Sparkles className="w-3.5 h-3.5" />
            2026 ZION NIGHT · 시나리오 시연 스튜디오
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenQr}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/12 hover:bg-white/20 backdrop-blur-md text-white text-xs font-bold border border-white/20 cursor-pointer transition"
            >
              <QrCode className="w-3.5 h-3.5 text-[#fde9a7]" />
              모바일 QR 스캔
            </button>
            <button
              type="button"
              onClick={onResetAllSampleData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/8 hover:bg-rose-500/30 backdrop-blur-md text-blue-100 text-xs font-semibold border border-white/15 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              샘플 리셋
            </button>
          </div>
        </div>

        {/* Center Editorial Copy — padded horizontally on sm+ so flanking mascots never touch text */}
        <div className="relative z-20 max-w-3xl mx-auto sm:px-36 lg:px-48 text-center space-y-3 sm:pb-4">
          <p className="text-xs sm:text-sm font-bold tracking-[0.18em] text-[#fde9a7]/90 uppercase">
            신 43년 거제교회 송구영신 프로젝트
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.15]">
            별빛 아래 하나 되는
            <br />
            <span className="text-gold-gradient">시온의 밤</span> 소통 웹앱
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed max-w-md mx-auto pt-1">
            기준 정답 <strong>‘{officialAnswer}’</strong>와 <strong>{participantCount}명</strong>의 샘플 성도 데이터가 준비되어 있습니다. 원하는 시나리오를 눌러 바로 체험해 보세요.
          </p>
        </div>

        {/* LEFT LARGE UPPER-BODY BLEED: 2D Cheongrangi */}
        <img
          src={CHEONGRANGI_SRC}
          alt="청랑이 일러스트"
          draggable={false}
          className="pointer-events-none select-none absolute -bottom-3 -left-4 sm:left-2 h-32 sm:h-44 lg:h-52 w-auto object-contain drop-shadow-[0_14px_28px_rgba(1,12,36,0.55)] z-10"
        />

        {/* RIGHT LARGE UPPER-BODY BLEED: 2D Cheongsuni with Sky Lantern */}
        <img
          src={CHEONGSUNI_SRC}
          alt="청순이 일러스트"
          draggable={false}
          className="pointer-events-none select-none absolute -bottom-3 -right-4 sm:right-2 h-32 sm:h-44 lg:h-52 w-auto object-contain drop-shadow-[0_14px_28px_rgba(1,12,36,0.55)] z-10"
        />
      </section>

      {/* Modern Bento Scenario Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {scenarios.map((sc) => {
          const isWide = Boolean(sc.spanWide);
          const isGold = sc.highlight === 'GOLD';
          const isRoyal = sc.highlight === 'ROYAL';

          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => onSelectScenario(sc.id)}
              className={`group relative overflow-hidden text-left p-6 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between gap-5 ${
                isWide ? 'md:col-span-2 bento-card-gold' : isGold ? 'bento-card-gold' : 'bento-card'
              } hover:ring-2 hover:ring-[#03317b]/40`}
            >
              {/* Subtle Corner Mascot Watermark on Wide & Royal Featured Cards */}
              {isWide && (
                <img
                  src={CHEONGSUNI_PEEK_SRC}
                  alt=""
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute -bottom-2 right-6 h-28 w-auto opacity-95 group-hover:scale-105 transition-transform"
                />
              )}
              {isRoyal && (
                <img
                  src={CHEONGRANGI_AWARD_SRC}
                  alt=""
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute -bottom-3 -right-2 h-28 w-auto opacity-20 group-hover:opacity-35 transition-opacity"
                />
              )}

              <div
                className={`space-y-2.5 relative z-10 ${
                  isWide ? 'sm:pr-36' : isRoyal ? 'sm:pr-24' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black tracking-wider text-[#03317b] bg-[#e9effb] px-2.5 py-1 rounded-lg">
                      {sc.num}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                        isGold
                          ? 'bg-[#fef4d1] text-[#7c5308]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {sc.phaseTag}
                    </span>
                  </div>

                  <span className="w-9 h-9 rounded-2xl bg-[#f2f5fb] text-[#03317b] group-hover:bg-[#03317b] group-hover:text-[#fde9a7] flex items-center justify-center transition-colors shrink-0">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>

                <h2 className="text-lg sm:text-xl font-extrabold text-[#0b1933] group-hover:text-[#03317b] transition-colors pt-0.5">
                  {sc.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-medium">
                  {sc.desc}
                </p>
              </div>

              <div
                className={`relative z-10 flex items-center justify-between pt-3 border-t border-slate-100 ${
                  isWide ? 'sm:pr-36' : isRoyal ? 'sm:pr-24' : ''
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#03317b]">
                  {sc.icon}
                  {sc.sampleAccount ?? '클릭하여 바로 열기'}
                </span>
                <span className="text-xs font-extrabold text-[#b88418] group-hover:translate-x-0.5 transition-transform">
                  열기 →
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
