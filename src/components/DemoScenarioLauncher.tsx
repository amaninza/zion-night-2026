import React from 'react';
import {
  ArrowUpRight,
  Award,
  Clock,
  FileCheck2,
  Lock,
  Mic,
  Monitor,
  Presentation,
  QrCode,
  RotateCcw,
  Scale,
  Sparkles,
  Tv,
  UserPlus,
} from 'lucide-react';
import {
  CHEONGRANGI_AWARD_SRC,
  CHEONGRANGI_SRC,
  CHEONGSUNI_PEEK_SRC,
  CHEONGSUNI_SRC,
} from '../lib/mascots';
import {
  GRAND_AWARD_TITLE,
  MOTTO_EMPATHY_TITLE,
  MOTTO_PROPHET_TITLE,
} from '../lib/talentScoring';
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
      id: 'SCENARIO_LIVE_BRIEFING',
      num: '01',
      phaseTag: '단상 무선 HDMI 브리핑·따라하기 전용 (실제 앱 그대로 · 당첨순위 미노출)',
      title: '🎤 성도 현장 시연 · 따라하기 모드 (①타이틀 표지 → ②QR → ③로그인 예시·한마디·표어 → ④등불 → ⑤표어·공감 → ⑥시상기준)',
      desc: '프로젝트에 그대로 띄워 [다음 ▶] 버튼으로 진행! ① 전 성도 이벤트 참여방법 안내 타이틀 → ② 대형 QR → ③ 홍길동 010-1234-[5678] 입력 예시·한마디·표어 작성 → ④ 실시간 등불 → ⑤ 서로 표어 보기 & 공감(♥) 클릭 → ⑥ 시상기준까지 5분 완벽 시연!',
      sampleAccount: '단상 무선 HDMI 성도 시연 모드 열기 (타이틀 표지부터 [다음 ▶] 진행)',
      icon: <Presentation className="w-5 h-5" />,
      highlight: 'GOLD',
      spanWide: true,
    },
    {
      id: 'SCENARIO_1_BEFORE_OPEN',
      num: '02',
      phaseTag: '전날 링크 배포 ~ 12/31 05:59',
      title: '06:00 오픈 카운트다운 대기화면',
      desc: '전날 링크 배포 후 접속 시 현재 시각 대신 새벽 06:00 오픈까지 남은 카운트다운 타이머가 작동합니다.',
      icon: <Clock className="w-5 h-5" />,
    },
    {
      id: 'SCENARIO_2_NEW_USER',
      num: '03',
      phaseTag: '12/31 06:00 오픈 ~ 23:00 마감',
      title: '선택창 직행 · 5가지 자유 참여 동선 · 중복로그인 차단',
      desc: '작성 전 먼저 구경·공감하기, 한마디만/표어만 작성하기, 이어서 작성하기 및 중복 로그인 시 관리자 본인확인 승인 요청을 체험합니다.',
      sampleAccount: '자동 입력 · 청년회 김신규 (5555)',
      icon: <UserPlus className="w-5 h-5" />,
      highlight: 'GOLD',
    },
    {
      id: 'SCENARIO_3_RETURNING_USER',
      num: '04',
      phaseTag: '온종일 자유 관람 · 중복 제출 방지',
      title: '기제출 성도 재접속 · 등불 & 표어 공감 둘러보기',
      desc: '아침에 제출한 성도님이 낮·저녁에 다시 접속해 다른 성도님들의 한마디 등불과 예상 표어에 공감을 누르는 화면입니다.',
      sampleAccount: '자동 로그인 · 장년회 홍길동 (1234)',
      icon: <FileCheck2 className="w-5 h-5" />,
    },
    {
      id: 'SCENARIO_4_CLOSED_2300',
      num: '05',
      phaseTag: '23:00 마감 완료 · 성도 채점 순위 철저 비공개!',
      title: '23:00 마감 안내 & 성도 화면 표어 순위 비공개 검증',
      desc: '시계 위치가 “작성이 종료되었습니다”로 전환되며, 공식 표어가 입력된 뒤에도 일반 성도 화면에는 채점 순위가 절대 노출되지 않습니다!',
      sampleAccount: '자동 로그인 · 청년회 이요한 (0124)',
      icon: <Lock className="w-5 h-5" />,
    },
    {
      id: 'SCENARIO_5_JUDGE_MOBILE',
      num: '06',
      phaseTag: '심사위원 전용 (전체 순위 비공개 · 마지막 [내 심사 최종 확정] 잠금)',
      title: `원터치 공연 심사표 & [최종 확정] 잠금 시뮬레이션`,
      desc: '공연 중 앞·뒤 팀 점수를 조절한 뒤 마지막에 [내 심사 최종 확정]을 누르면 즉시 잠기며 강사님·사회자 화면의 결과 열람 버튼이 활성화됩니다!',
      sampleAccount: '미확정 샘플 진입 · 심사위원4 (1004) → 확정 버튼 눌러보기!',
      icon: <Scale className="w-5 h-5" />,
      highlight: 'GOLD',
    },
    {
      id: 'SCENARIO_MC_STAGE',
      num: '07',
      phaseTag: '사회자 전용 계정 (사회자 / 2026) · 심사 전원 확정 시 순위 활성화',
      title: `사회자 전용 진행 큐시트 & 공연 심사평가 수상 배정표`,
      desc: '심사위원 전원 최종확정(또는 방송실 마감) 시 [심사평가 순위·수상 명단] 버튼이 활성화되어 부문상(참가팀 수 연동) → 거제 플라잉상 순서와 배정 원리를 확인합니다.',
      sampleAccount: '사회자 전용 진행 뷰 열기 (사회자 / 2026)',
      icon: <Mic className="w-5 h-5" />,
      highlight: 'ROYAL',
    },
    {
      id: 'SCENARIO_6_PASTOR_AWARD',
      num: '08',
      phaseTag: '담임강사님 전용 계정 (강사님 / 1231) · 공연 순위 + 표어 순위 통합 열람',
      title: `담임강사님 단상 뷰 (공연 심사평가 순위 + 🔮 ${MOTTO_PROPHET_TITLE} + 💓 ${MOTTO_EMPATHY_TITLE})`,
      desc: '심사 확정 시 활성화되는 공연 수상 배정표와 강사님께만 공개되는 표어 채점 순위(1위→2위→3위 정방향 차순위 승계)·성도 공감 순위를 열람합니다.',
      sampleAccount: '담임강사님 단상 시상 뷰 열기 (강사님 / 1231)',
      icon: <Award className="w-5 h-5" />,
      highlight: 'GOLD',
    },
    {
      id: 'SCENARIO_7_CONTROL_DESK',
      num: '09',
      phaseTag: '방송실 모니터 1 전용 (?window=control · 관리자 전용)',
      title: '듀얼모니터 통합 송출 조작창 (중복로그인 승인 · 다음 슬라이드 미리보기 · 디졸브 음소거)',
      desc: '송출 전용 새 창(?window=projector) 연동, 전 계정 중복 로그인 본인확인 승인(기존 접속 즉시 차단), 1.8초 BGM 디졸브 음소거, 심사 마감을 통합 제어합니다.',
      sampleAccount: '방송실 마스터 컨트롤 데스크 열기',
      icon: <Monitor className="w-5 h-5" />,
      highlight: 'GOLD',
      spanWide: true,
    },
    {
      id: 'SCENARIO_8_BROADCAST_PROJECTOR',
      num: '10',
      phaseTag: '본당 프로젝터 송출 화면 (?window=projector · 기본 시작: 한마디 등불월)',
      title: `본당 스크린 전체 연출 (등불월 → 13초 공연오프닝·부문상·${GRAND_AWARD_TITLE} → ${MOTTO_PROPHET_TITLE}(1→2→3위) → ${MOTTO_EMPATHY_TITLE} → 엔딩)`,
      desc: `처음 켜자마자 한마디 등불월이 흐르며, 장기자랑 전원 수상 연출과 1위부터 발표되는 ${MOTTO_PROPHET_TITLE}(청랑·청순 차순위 당김 포함), ${MOTTO_EMPATHY_TITLE}까지 완벽히 이어집니다.`,
      sampleAccount: '16:9 본당 프로젝터 화면 바로 보기 (← → 키보드 · F 전체화면 · M 디졸브음소거)',
      icon: <Tv className="w-5 h-5" />,
      highlight: 'ROYAL',
      spanWide: true,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-5 sm:py-8 px-4 space-y-7">
      <section className="brand-royal-hero rounded-[2rem] relative overflow-hidden text-white pt-6 pb-32 sm:py-10 px-5 sm:px-10">
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 mb-6 sm:mb-8">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full brand-gold-badge font-extrabold text-xs tracking-tight">
            <Sparkles className="w-3.5 h-3.5" />
            신 43년 거제교회 시온의 밤 · 통합 운영 & 시연 스튜디오
          </span>

          <div className="flex items-center gap-2 flex-wrap">
            <a
              href="./proposal/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-400/20 hover:bg-amber-400/35 text-[#fde9a7] text-xs font-extrabold border border-[#fde9a7]/40 transition"
            >
              <Presentation className="w-3.5 h-3.5" />
              기획안 16:9 슬라이드
            </a>
            <button
              type="button"
              onClick={onOpenQr}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/12 hover:bg-white/20 backdrop-blur-md text-white text-xs font-bold border border-white/20 cursor-pointer transition"
            >
              <QrCode className="w-3.5 h-3.5 text-[#fde9a7]" />
              성도 접속용 QR
            </button>
            <button
              type="button"
              onClick={onResetAllSampleData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/8 hover:bg-rose-500/30 backdrop-blur-md text-blue-100 text-xs font-semibold border border-white/15 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              샘플 32명 복원 리셋
            </button>
          </div>
        </div>

        <div className="relative z-20 max-w-3xl mx-auto sm:px-36 lg:px-48 text-center space-y-3 sm:pb-4">
          <p className="text-xs sm:text-sm font-bold tracking-[0.18em] text-[#fde9a7]/90 uppercase">
            신 43년 거제교회 시온의 밤 공식 플랫폼
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.15]">
            하나 된 마음,
            <br />
            <span className="text-gold-gradient">함께 날다</span>
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed max-w-lg mx-auto pt-1">
            단상 무선 HDMI 현장 시연 모드(01번) · 심사위원 최종확정 잠금(06번) · 사회자·강사님 전용 순위 열람(07·08번) · 방송실 듀얼모니터 조작창(09번)이 준비되어 있습니다. (현재 데이터: <strong>{participantCount}명</strong> · 기준 표어: <strong>‘{officialAnswer}’</strong>)
          </p>
        </div>

        <img
          src={CHEONGRANGI_SRC}
          alt="청랑이 일러스트"
          draggable={false}
          className="pointer-events-none select-none absolute -bottom-3 -left-4 sm:left-2 h-32 sm:h-44 lg:h-52 w-auto object-contain drop-shadow-[0_14px_28px_rgba(1,12,36,0.55)] z-10"
        />

        <img
          src={CHEONGSUNI_SRC}
          alt="청순이 일러스트"
          draggable={false}
          className="pointer-events-none select-none absolute -bottom-3 -right-4 sm:right-2 h-32 sm:h-44 lg:h-52 w-auto object-contain drop-shadow-[0_14px_28px_rgba(1,12,36,0.55)] z-10"
        />
      </section>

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
