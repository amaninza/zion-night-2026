import React from 'react';
import {
  Award,
  Clock,
  Eye,
  FileCheck2,
  Image as ImageIcon,
  Play,
  QrCode,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { CHEONGRANGI_SRC, CHEONGSUNI_SRC } from '../lib/mascots';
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
    badge: string;
    title: string;
    desc: string;
    sampleAccount?: string;
    icon: React.ReactNode;
    featured?: boolean;
  }[] = [
    {
      id: 'SCENARIO_1_BEFORE_OPEN',
      badge: '시나리오 1 · 12/31 18:00 이전',
      title: '오픈 전 대기 안내 화면',
      desc: '저녁 6시 오픈 전에 QR로 미리 접속한 성도님께 청랑이·청순이가 안내하는 대기 화면입니다.',
      icon: <Clock className="w-6 h-6 text-[#03317b]" />,
    },
    {
      id: 'SCENARIO_2_NEW_USER',
      badge: '시나리오 2 · 18:00 ~ 23:55 입력',
      title: '신규 성도 직접 입력 · 2차 확정창 체험',
      desc: '공지 확인 후 직접 한마디와 예상 표어를 작성해 보고, 수정 불가 경고창 및 게시판을 체험합니다.',
      sampleAccount: '샘플 자동입력: 청년회 김신규 / 5555',
      icon: <UserPlus className="w-6 h-6 text-[#b88418]" />,
      featured: true,
    },
    {
      id: 'SCENARIO_3_RETURNING_USER',
      badge: '시나리오 3 · 중복 입력 방지 확인',
      title: '이미 제출한 성도 재접속 (홍길동)',
      desc: '이미 작성을 마친 성도가 재접속했을 때 본인 기록 확인 및 별빛·풍등 캔버스로 이어집니다.',
      sampleAccount: '샘플 자동로그인: 장년회 홍길동 / 1234',
      icon: <FileCheck2 className="w-6 h-6 text-[#03317b]" />,
    },
    {
      id: 'SCENARIO_4_UNREGISTERED_BLOCKED',
      badge: '시나리오 4 · 23:55 마감 후 보안',
      title: '미참여자 마감 후 열람 차단 확인',
      desc: '정해진 시간(18:00~23:55) 안에 기록을 남기지 않은 사람이 마감 후 조회를 시도할 때 차단되는 화면입니다.',
      sampleAccount: '샘플 자동입력: 장년회 박미참 / 9999',
      icon: <ShieldAlert className="w-6 h-6 text-rose-700" />,
    },
    {
      id: 'SCENARIO_5_RANKING_RESULT',
      badge: '시나리오 5 · 표어 발표 직후 성도 화면',
      title: '전체 순위표 & 하단 내 순위 고정 화면',
      desc: `‘${officialAnswer}’ 기준 채점 순위표(띄어쓰기·어순 반영)와 스크롤해도 고정되는 내 순위 네모 박스를 확인합니다.`,
      sampleAccount: '샘플 자동로그인: 청년회 이요한 / 0124 (띄어쓰기 차이 3위)',
      icon: <Trophy className="w-6 h-6 text-[#b88418]" />,
      featured: true,
    },
    {
      id: 'SCENARIO_6_PASTOR_AWARD',
      badge: '시나리오 6 · 담임강사님 단상 전용',
      title: '강사님 순위 호명 & 이색·재밌는 표어 시상 뷰',
      desc: '단상에서 넘겨보며 시상하시기 편한 큰 글씨 순위표와 손오공 등 재치·엉뚱한 이색 표어 선정 전용 화면입니다.',
      sampleAccount: '단상 시상 전용 모드 (손오공 외 이색표어 포함)',
      icon: <Award className="w-6 h-6 text-[#03317b]" />,
      featured: true,
    },
    {
      id: 'SCENARIO_7_ADMIN_BANNER',
      badge: '시나리오 7 · 관리자 전용 (나만 가능)',
      title: '메시지 선별 · 시온의 밤 별빛·풍등 현수막 출력기',
      desc: '성도들의 한마디 오타를 다듬고 청랑이·청순이가 함께하는 성전 본당 현수막을 초고화질 SVG/PNG로 즉시 생성합니다.',
      sampleAccount: '관리자 전용 모드 (별빛·풍등 현수막 실시간 미리보기)',
      icon: <ImageIcon className="w-6 h-6 text-[#03317b]" />,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-6 px-4 space-y-6">
      {/* Luxury Brand Royal Blue + Year-End Champagne Gold Hero with Mascots */}
      <section className="brand-royal-hero text-white rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full brand-gold-badge font-extrabold text-xs sm:text-sm">
            <Sparkles className="w-4 h-4" />
            강사님 사전 시연 · 보고용 샘플 런처
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenQr}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/22 text-white text-xs sm:text-sm font-extrabold border border-[#fbe8a6]/45 cursor-pointer transition"
            >
              <QrCode className="w-4 h-4 text-[#fbe8a6]" />
              휴대폰 QR코드 띄우기
            </button>
            <button
              type="button"
              onClick={onResetAllSampleData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-rose-500/35 text-blue-100 text-xs sm:text-sm font-bold border border-white/20 cursor-pointer transition"
            >
              <RotateCcw className="w-4 h-4" />
              샘플 입력 전체 리셋
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2.5 text-center md:text-left flex-1">
            <p className="text-xs sm:text-sm font-extrabold tracking-widest uppercase text-[#fbe8a6]">
              2026 YEAR-END ZION NIGHT · GEOJE CHURCH
            </p>
            <h1 className="font-jua text-2xl sm:text-4xl text-white leading-snug">
              신 43년 거제교회 <span className="text-[#fbe8a6]">시온의 밤</span> 소통 웹앱
            </h1>
            <p className="text-sm sm:text-base text-blue-100/95 leading-relaxed">
              청랑이·청순이와 함께하는 한 해 돌아보기 & 새해 표어 맞추기 공간입니다.
              <br className="hidden sm:inline" /> 아래 카드를 누르시면 <strong>신 43년 표어 “{officialAnswer}”</strong> 기준(총 <strong>{participantCount}명</strong> 샘플 데이터)으로 각 시나리오 화면을 즉시 확인하실 수 있습니다.
            </p>
          </div>

          {/* Official Mascots Cheongrangi & Cheongsuni */}
          <div className="flex items-end justify-center gap-2 shrink-0 px-4 py-2 rounded-3xl bg-white/8 border border-[#fbe8a6]/30 shadow-inner">
            <div className="text-center mascot-bob">
              <img
                src={CHEONGRANGI_SRC}
                alt="마스코트 청랑이"
                className="h-24 sm:h-28 w-auto mx-auto drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]"
              />
              <span className="inline-block mt-1 text-[11px] font-extrabold text-[#fbe8a6] bg-[#011c4a]/80 px-2.5 py-0.5 rounded-full border border-[#fbe8a6]/40">
                청랑이
              </span>
            </div>
            <div className="text-center mascot-bob" style={{ animationDelay: '0.9s' }}>
              <img
                src={CHEONGSUNI_SRC}
                alt="마스코트 청순이"
                className="h-25 sm:h-29 w-auto mx-auto drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]"
              />
              <span className="inline-block mt-1 text-[11px] font-extrabold text-pink-200 bg-[#011c4a]/80 px-2.5 py-0.5 rounded-full border border-pink-300/40">
                청순이
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Scenario Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {scenarios.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => onSelectScenario(sc.id)}
            className={`text-left rounded-3xl p-5 sm:p-6 bg-white border-2 shadow-sm hover:shadow-xl transition flex flex-col justify-between gap-4 cursor-pointer group ${
              sc.featured
                ? 'border-[#e2b040]/85 hover:border-[#03317b]'
                : 'border-[#03317b]/15 hover:border-[#03317b]'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                    sc.featured
                      ? 'bg-[#fef6dc] text-[#7c5308] border border-[#e2b040]/60'
                      : 'bg-[#eef3fb] text-[#03317b]'
                  }`}
                >
                  {sc.badge}
                </span>
                <div className="p-2.5 rounded-2xl bg-[#f4f7fc] border border-[#03317b]/15 group-hover:scale-105 transition">
                  {sc.icon}
                </div>
              </div>

              <h2 className="font-jua text-xl sm:text-2xl text-[#021c47] group-hover:text-[#03317b] transition">
                {sc.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{sc.desc}</p>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <span className="text-xs font-bold text-[#03317b]">
                {sc.sampleAccount ?? '클릭하여 바로 화면 확인'}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-white bg-[#03317b] group-hover:bg-[#063f8e] px-3.5 py-1.5 rounded-xl border border-[#e2b040]/60 transition">
                <Play className="w-3.5 h-3.5 fill-current text-[#fbe8a6]" />
                시연 보기
              </span>
            </div>
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl p-4 border border-[#03317b]/20 text-xs sm:text-sm text-slate-600 flex items-center gap-2.5 shadow-xs">
        <Eye className="w-5 h-5 text-[#03317b] shrink-0" />
        <span>
          어떤 화면으로 이동하시든 상단 바의 <strong>[🏠 첫 샘플 홈]</strong> 버튼으로 즉시 돌아올 수 있으며, <strong>[🔄 샘플 입력 리셋]</strong>을 누르면 시연 중 입력한 테스트 기록이 초기 상태로 되돌아갑니다.
        </span>
      </div>
    </div>
  );
};
