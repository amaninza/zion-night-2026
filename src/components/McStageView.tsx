import React, { useMemo, useState } from 'react';
import {
  Lock,
  LogOut,
  Mic,
  Sparkles,
  Type,
} from 'lucide-react';
import { CHEONGRANGI_AWARD_SRC, CHEONGSUNI_SRC } from '../lib/mascots';
import { computeTalentAwards, GRAND_AWARD_TITLE } from '../lib/talentScoring';
import type { TalentState } from '../lib/types';
import { TalentEvaluationReport } from './TalentEvaluationReport';

interface McStageViewProps {
  mcName: string;
  talentState: TalentState;
  onExitRole: () => void;
}

/**
 * Dedicated MC ('사회자') Stage Progression & Talent Show Award Ceremony View
 * Strictly authorized to view Talent Show evaluation rankings & award assignments
 * as soon as all judges press [내 심사 최종 확정] (or Admin locks voting).
 */
export const McStageView: React.FC<McStageViewProps> = ({
  mcName,
  talentState,
  onExitRole,
}) => {
  const [largeFont, setLargeFont] = useState(true);
  const talentAwards = useMemo(() => computeTalentAwards(talentState), [talentState]);

  const activeTeams = useMemo(
    () => [...talentState.teams].filter((t) => t.active).sort((a, b) => a.order - b.order),
    [talentState.teams]
  );

  return (
    <div className="max-w-5xl mx-auto py-4 px-4 space-y-5 pb-16">
      <header className="brand-royal-hero text-white rounded-[2rem] p-5 sm:p-8 relative overflow-hidden space-y-4">
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full brand-gold-badge font-extrabold text-xs">
              <Mic className="w-3.5 h-3.5" />
              사회자({mcName}) 전용 진행 · 시상 큐시트
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-200 font-bold bg-white/10 px-2.5 py-1 rounded-full">
              <Lock className="w-3 h-3" /> 강사님 · 사회자 · 관리자 전용 열람
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLargeFont((v) => !v)}
              aria-pressed={largeFont}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                largeFont
                  ? 'brand-gold-badge'
                  : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              {largeFont ? '큰 글씨 ON' : '기본 글씨'}
            </button>
            <button
              type="button"
              onClick={onExitRole}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-white/12 hover:bg-white/22 text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              로그아웃
            </button>
          </div>
        </div>

        <div className="relative z-20 text-center py-1 max-w-2xl mx-auto lg:px-12 space-y-1.5">
          <span className="text-xs font-bold text-[#fde9a7] block">
            신 43년 거제교회 시온의 밤 · 『하나 된 마음, 함께 날다』
          </span>
          <h1 className="font-jua text-3xl sm:text-5xl text-gold-gradient tracking-wide">
            라이트봉 바통 릴레이 & 공연 시상 진행석
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/90 font-semibold">
            심사위원 전원이 <strong>[최종 확정]</strong>을 누르면 아래 <strong>심사평가 순위 및 수상 명단</strong>이 즉시 활성화됩니다!
          </p>
        </div>

        <img
          src={CHEONGRANGI_AWARD_SRC}
          alt=""
          aria-hidden="true"
          className="hidden lg:block pointer-events-none select-none absolute -bottom-3 left-3 h-32 w-auto drop-shadow-2xl z-10"
        />
        <img
          src={CHEONGSUNI_SRC}
          alt=""
          aria-hidden="true"
          className="hidden lg:block pointer-events-none select-none absolute -bottom-3 right-3 h-32 w-auto drop-shadow-2xl z-10"
        />
      </header>

      {/* Stage Progression Summary Strip */}
      <section className="bento-card p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-[#03317b]">
          <Sparkles className="w-4 h-4 text-amber-600" />
          시온의 밤 1시간 무대 진행 흐름 요약 (총 {activeTeams.length}팀 참가)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs font-bold">
          {[
            { step: '1. 오프닝', desc: '아이스브레이킹 후 사회자 라이트봉 첫 전달' },
            { step: '2. 바통 릴레이', desc: `1~${activeTeams.length}팀 무대 간 멘트 끊김 없이 빛으로 연결` },
            { step: '3. 비전 영상', desc: '사회자 라이트봉 퍼포먼스 → 신 44년 청사진 영상' },
            { step: '4. 편지 낭독', desc: '담임강사님 6개월 소회 편지 (이때 심사 최종확정 완료!)' },
            { step: '5. 공연 시상식', desc: `부문상 ${talentAwards.categoryAssignments.length}개 먼저 → 🏆 ${GRAND_AWARD_TITLE} 피날레!` },
          ].map((item) => (
            <div key={item.step} className="rounded-2xl bg-[#f4f7fc] p-3 border border-slate-200/80 space-y-1">
              <strong className="text-[#03317b] block">{item.step}</strong>
              <p className="text-slate-600 leading-snug">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Activated Talent Show Evaluation Report (Auto-opens on MC view once finalized!) */}
      <TalentEvaluationReport
        talentState={talentState}
        talentAwards={talentAwards}
        viewerRoleLabel="사회자"
        largeFont={largeFont}
        defaultExpandedWhenFinalized
      />
    </div>
  );
};
